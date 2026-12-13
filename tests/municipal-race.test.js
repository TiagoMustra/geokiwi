import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {raceTime,validRaceOrder,raceChannel} from '../src/lib/municipal-race.js';
import {normalizeAnswer} from '../src/lib/game.js';

const names=JSON.parse(readFileSync(new URL('../src/data/municipios-index.json',import.meta.url)));
test('competition uses each municipality exactly once',()=>{
  const ids=names.map(m=>m.id);
  assert.ok(validRaceOrder([...ids].reverse(),ids));
  assert.ok(!validRaceOrder(ids.slice(1),ids));
  assert.ok(!validRaceOrder([...ids.slice(1),ids[1]],ids));
  assert.ok(!validRaceOrder([...ids.slice(1),'xxxx'],ids));
});
test('timer truncates hundredths and retains hours in minutes',()=>{
  assert.equal(raceTime(60599),'01:00.59');
  assert.equal(raceTime(3600040),'60:00.04');
  assert.equal(raceTime(92500,false),'01:32');
});
test('typed and map demos rank independently, accept accents and preserve a higher score',async()=>{
  const memory=new Map();
  globalThis.sessionStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)};
  try{
    const {demoRace,demoBoard}=await import('../src/lib/municipal-demo.js');
    for(const typed of [false,true]){
      for(const correct of [308,307,0]){
        const {queue,token}=await demoRace('start',{typed});
        let receipt;
        for(const [index,id] of queue.entries()){
          const label=names.find(n=>n.id===id).label.split(' (')[0];
          const answer=index>=correct?'':typed?normalizeAnswer(label):id;
          receipt=await demoRace('answer',{index,token,answer});
        }
        assert.equal(receipt.hits,correct);
        assert.equal(receipt.record,correct===308);
        assert.equal(demoBoard(typed).find(r=>r.is_you).hits,308);
      }
      if(!typed)assert.equal(demoBoard(true).find(r=>r.is_you).hits,291);
    }
  }finally{delete globalThis.sessionStorage;}
});
test('answer requests are ordered, stop cancels pending answers, final closes queue',async()=>{
  const calls=[];
  const send=async(a,d)=>{calls.push([a,d.token,d.index]);return {hits:302};};
  const race=raceChannel(send,'run',assert.fail);
  race.submit('answer',{index:0});
  race.submit('answer',{index:1});
  assert.equal((await race.submit('answer',{index:307})).hits,302);
  race.stop();
  assert.equal(race.submit('pulse'),undefined);
  assert.deepEqual(calls.map(c=>c[2]),[0,1,307]);
  const other=raceChannel(send,'other',assert.fail);
  const pending=other.submit('answer',{index:0});
  other.stop();
  await pending;
  assert.deepEqual(calls.slice(3),[['stop','other',undefined]]);
});
test('lost acknowledgement retries once with identical index, rejected runs end',async()=>{
  const seen=[];
  let invalid=false;
  const race=raceChannel(async(a,data)=>{
    seen.push(data);
    if(seen.length===1)throw Error('offline');
    if(seen.length>2)throw Object.assign(Error('expired'),{code:'P0001'});
  },'token',()=>{invalid=true;});
  await race.submit('answer',{index:6,answer:'coimbra'});
  assert.deepEqual(seen[0],seen[1]);
  await race.submit('pulse');
  assert.equal(invalid,true);
  assert.equal(race.submit('answer',{index:7}),undefined);
});
