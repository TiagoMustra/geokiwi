import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rankedModes, rankedMode, familyModes, familyResult, boardLabel } from '../src/lib/ranked-modes.js';
import { demoRace, demoBests, demoBoard } from '../src/lib/municipal-demo.js';
import { validRaceOrder, raceChannel } from '../src/lib/municipal-race.js';
import { normalizeAnswer } from '../src/lib/game.js';
import { capitalName } from '../src/i18n/locale.js';
import countries from '../src/data/countries.json' with {type:'json'};

test('seven additional boards score full runs independently, including PT and EN capitals', async t=>{
  const states=JSON.parse(readFileSync(new URL('../public/maps/estados.json',import.meta.url)));
  const memory=new Map();
  const storage=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage');
  Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)}});
  t.after(()=>{if(storage)Object.defineProperty(globalThis,'sessionStorage',storage);else delete globalThis.sessionStorage;});
  t.mock.method(globalThis,'fetch',async url=>{
    assert.equal(url,'/maps/estados.json');
    return {json:async()=>states};
  });
  assert.equal(rankedModes.length,9);
  for(const mode of rankedModes.filter(m=>!m.municipal)){
    const {queue,token}=await demoRace('start',{mode:mode.id});
    const pool=mode.size===50?states.features:countries.filter(c=>c.isCountry);
    assert.equal(queue.length,mode.size);
    assert.ok(validRaceOrder(queue,pool.map(item=>item.id)));
    assert.ok(familyModes(mode).includes(mode));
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
  assert.equal(memory.size,7);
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

test('No borders has an independent board and a third result in the Countries profile',()=>{
  const borderless=rankedMode(13);
  assert.equal(boardLabel(borderless,false),'Países · Sem fronteiras');
  assert.equal(boardLabel(borderless,true),'Countries · No borders');
  assert.equal(borderless.typed,false);
  const family=familyModes(borderless);
  assert.deepEqual(family.map(m=>m.id),[1,2,13]);
  for(const current of family){
    const row={hits:190, country_results:{1:{hits:182},2:{hits:173},13:{hits:167}}};
    for(const mode of family){
      const expected=current===mode?row:row.country_results[mode.id];
      assert.equal(familyResult(row,current,mode),expected);
    }
  }
  const oldRow={other_result:{hits:185}};
  assert.equal(familyResult(oldRow,rankedMode(1),rankedMode(2)),oldRow.other_result);
  assert.equal(familyResult(oldRow,rankedMode(1),borderless),undefined);
  assert.equal(familyResult({country_results:{}},borderless,rankedMode(2)),null);
  assert.equal(familyResult(oldRow,rankedMode(12),rankedMode(7)),oldRow.other_result);
});

test('No borders only keeps solved countries on the normal map',async()=>{
  const {createGame,gameReducer}=await import('../src/lib/game.js');
  const pool=countries.filter(c=>c.isCountry);
  const normal=createGame({mode:13,region:'mundo',pool,keepCorrect:false});
  assert.equal(normal.keepCorrect,true);
  const ranked=gameReducer(normal,{type:'RANKED_QUEUE',queue:pool});
  assert.equal(ranked.keepCorrect,false);
  assert.equal(ranked.usedMapHints,false);
  assert.equal(gameReducer(ranked,{type:'ANSWER',value:pool[0].id}).answers[0].correct,true);
  assert.equal(gameReducer(ranked,{type:'ANSWER',value:pool[1].id}).answers[0].correct,false);
});
