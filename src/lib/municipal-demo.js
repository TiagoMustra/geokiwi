// Dev-only sample leaderboard. Never connects to an account or writes a score remotely.
import { makeQueue, normalizeAnswer } from './game.js';
import municipalities from '../data/municipios-index.json' with { type: 'json' };
const runs = new Map();
const names = ['NorteSul','GeoRita','Lince','PontoCardeal','TugaAtlas','Vasco','Andorinha','Serra','Navegador','Aveiro'];
function standings(typed) {
  const sample = names.map((display_name,i)=>({display_name,hat:['angler','mushroom','frog'][i%3],scarf:['fern','bow','striped'][i%3],frame:['moonlight','aurora','rose','holly','ember'][i%5],
    hits:308-Math.floor(i/2)-(typed?3:0),elapsed_ms:436280+i*28443+(typed?190420:0)}));
  const self = JSON.parse(sessionStorage.getItem('demo-best-'+typed)) ||
    {hits:typed?291:306,elapsed_ms:typed?904130:563720};
  return [...sample,{...self,is_you:true,display_name:'KiwiDemo',frame:'aurora'}]
    .sort((a,b)=>b.hits-a.hits || a.elapsed_ms-b.elapsed_ms).map((row,i)=>({...row,position:i+1}));
}
export function demoBoard(typed) {
  const others = standings(!typed);
  return standings(typed).map(row => ({...row, other_result:others.find(r=>r.display_name===row.display_name)}));
}
export async function demoRace(action,data) {
  if(action==='start'){
    const token=crypto.randomUUID(),queue=makeQueue(municipalities.map(m=>m.id),1);
    runs.set(token,{queue,typed:data.typed,start:performance.now(),hits:0});
    return {queue,token};
  }
  const run=runs.get(data.token);
  if(action==='stop')runs.delete(data.token);
  if(action!=='answer')return {};
  const id=run.queue[data.index],label=municipalities.find(m=>m.id===id).label;
  if(run.typed?[label,label.split(' (')[0]].map(normalizeAnswer).includes(data.answer):data.answer===id)run.hits++;
  if(data.index!==307)return {};
  runs.delete(data.token);
  const hits=run.hits,elapsed_ms=Math.floor(performance.now()-run.start);
  const previous=demoBoard(run.typed).find(r=>r.is_you);
  const record=hits>previous.hits || (hits===previous.hits && elapsed_ms<previous.elapsed_ms);
  if(record)sessionStorage.setItem('demo-best-'+run.typed,JSON.stringify({hits,elapsed_ms}));
  return {hits,elapsed_ms,record,position:demoBoard(run.typed).find(r=>r.is_you).position,
    gain:record&&hits===previous.hits?previous.elapsed_ms-elapsed_ms:null};
}
