import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rankedModes, rankedMode } from '../src/lib/ranked-modes.js';
import { demoRace, demoBests, demoBoard } from '../src/lib/municipal-demo.js';
import { validRaceOrder, raceChannel } from '../src/lib/municipal-race.js';
import { normalizeAnswer } from '../src/lib/game.js';
import { capitalName } from '../src/i18n/locale.js';
import countries from '../src/data/countries.json' with {type:'json'};

test('six additional boards score full runs independently, including PT and EN capitals', async t=>{
  const states=JSON.parse(readFileSync(new URL('../public/maps/estados.json',import.meta.url)));
  const memory=new Map();
  const storage=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage');
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)}});
  t.after(()=>{if(storage)Object.defineProperty(globalThis,'sessionStorage',storage);else delete globalThis.sessionStorage;});
  t.mock.method(globalThis,'fetch',async url=>{
    assert.equal(url,'/maps/estados.json');
    return {json:async()=>states};
  });
  assert.equal(rankedModes.length,8);
  for(const mode of rankedModes.filter(m=>!m.municipal)){
    const {queue,token}=await demoRace('start',{mode:mode.id});
    const pool=mode.size===50?states.features:countries.filter(c=>c.isCountry);
    assert.equal(queue.length,mode.size);
    assert.ok(validRaceOrder(queue,pool.map(item=>item.id)));
    assert.equal(rankedMode(mode.other).other,mode.id);
    let response;
    for(const [index,id] of queue.entries()){
      const c=pool.find(c=>c.id===id);
      const answer=mode.typed?normalizeAnswer(mode.id===12?c.properties.name:mode.id===4?capitalName(c,index%2?'pt':'en'):c.aliases[0]):id;
      response=await demoRace('answer',{token,index,answer});
      if(index<mode.size-1)assert.deepEqual(response,{});
    }
    assert.equal(response.hits,mode.size);
    assert.equal(demoBoard(mode.typed,mode.id).find(r=>r.is_you).hits,mode.size);
  }
  assert.equal(memory.size,6);
  assert.ok(demoBests().every(r=>r.hits===rankedMode(r.mode).size));
});
test('final answer closes only the corresponding size of race',async()=>{
  for(const size of [50,197,308]){
    const sent=[];
    const channel=raceChannel(async action=>sent.push(action),'token',assert.fail,size);
    await channel.submit('answer',{index:size-1});
    channel.stop();
    assert.equal(channel.submit('pulse'),undefined);
    assert.deepEqual(sent,['answer']);
  }
});
