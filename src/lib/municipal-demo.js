// Dev-only sample leaderboard. Never connects to an account or writes a score remotely.
import { rankedMode, rankedModes, familyModes } from './ranked-modes.js';
import countries from '../data/countries.json' with {type:'json'};
import { matchesAnswer, makeQueue, normalizeAnswer } from './game.js';
import municipalities from '../data/municipios-index.json' with { type: 'json' };
const runs = new Map();
const names = ['NorteSul','GeoRita','Lince','PontoCardeal','TugaAtlas','Vasco','Andorinha','Serra','Navegador','Aveiro'];
const storageKey = mode => 'demo-best-'+(mode.municipal?mode.typed:mode.id);
function standings(mode) {
  const {size,typed}=mode;
  const sample = names.map((display_name,i)=>({display_name,hat:['angler','mushroom','frog'][i%3],scarf:['fern','bow','striped'][i%3],frame:['moonlight','aurora','rose','holly','ember'][i%5],
    hits:size-Math.floor(i/2)-(typed?3:0),elapsed_ms:436280+i*28443+(typed?190420:0)}));
  const self = JSON.parse(sessionStorage.getItem(storageKey(mode))) ||
    {hits:size-(typed?17:2),elapsed_ms:typed?904130:563720};
  return [...sample,{...self,is_you:true,display_name:'KiwiDemo',frame:'aurora'}]
    .sort((a,b)=>b.hits-a.hits || a.elapsed_ms-b.elapsed_ms).map((row,i)=>({...row,mode:mode.id,position:i+1}));
}
export function demoBests(){
  return rankedModes.filter(m=>!m.municipal).map(m=>standings(m).find(row=>row.is_you));
}
export function demoBoard(typed,id=typed?11:5) {
  const mode=rankedMode(id);
  const related = familyModes(mode).filter(item=>item.id!==id).map(standings);
  return standings(mode).map(row => {
    const results=related.map(rows=>rows.find(r=>r.display_name===row.display_name));
    const other_result=id===13?null:results[0];
    if (mode.category!=='paises') return {...row,other_result};
    const country_results=Object.fromEntries([row,...results].map(({mode,position,hits,elapsed_ms})=>
      [mode,{position,hits,elapsed_ms}]));
    return {...row,other_result,country_results};
  });
}
export async function demoRace(action,data) {
  if(action==='start'){
    const mode=rankedMode(data.mode??(data.typed?11:5));
    const pool=mode.municipal?municipalities:mode.category==='regionais'?
      (await (await fetch('/maps/estados.json')).json()).features:countries.filter(c=>c.isCountry);
    const token=crypto.randomUUID(),queue=makeQueue(pool.map(m=>String(m.id)),1);
    runs.set(token,{queue,pool,mode,typed:mode.typed,start:performance.now(),hits:0});
    return {queue,token};
  }
  const run=runs.get(data.token);
  if(action==='stop')runs.delete(data.token);
  if(action!=='answer')return {};
  const id=run.queue[data.index],target=run.pool.find(m=>String(m.id)===id);
  const correct=!run.typed ? data.answer===id : run.mode.municipal ?
    [target.label,target.label.split(' (')[0]].map(normalizeAnswer).includes(data.answer) :
    run.mode.id===12 ? normalizeAnswer(target.properties.name)===data.answer :
    matchesAnswer(target,run.mode.id,data.answer);
  if(correct)run.hits++;
  if(data.index!==run.queue.length-1)return {};
  runs.delete(data.token);
  const hits=run.hits,elapsed_ms=Math.floor(performance.now()-run.start);
  const previous=demoBoard(run.typed,run.mode.id).find(r=>r.is_you);
  const record=hits>previous.hits || (hits===previous.hits && elapsed_ms<previous.elapsed_ms);
  if(record)sessionStorage.setItem(storageKey(run.mode),JSON.stringify({hits,elapsed_ms}));
  return {hits,elapsed_ms,record,position:demoBoard(run.typed,run.mode.id).find(r=>r.is_you).position,
    gain:record&&hits===previous.hits?previous.elapsed_ms-elapsed_ms:null};
}
