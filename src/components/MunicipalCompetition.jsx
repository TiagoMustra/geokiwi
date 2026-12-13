import {useEffect,useState} from 'react';
import {useAccount} from '../auth/AccountProvider.jsx';
import {useLocale} from '../i18n/LocaleContext.jsx';
import Avatar from '../auth/Avatar.jsx';
import {cosmeticFor} from '../lib/profile-cosmetics.js';
import {raceTime} from '../lib/municipal-race.js';
import {demo} from './useMunicipalRace.js';
import {Icon} from './Icon.jsx';
import Modal from './Modal.jsx';
import '../municipal.css';

// Enable public competition only once the leaderboard RPCs are deployed.
const competitionEnabled = import.meta.env.DEV || import.meta.env.VITE_MUNICIPAL_COMPETITION === 'true';

function useBoard(typed){
  const {client,user}=useAccount();
  const [data,setData]=useState(null);
  const [retry,refresh]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    setData(null);
    async function read(){
      if(demo)return (await import('../lib/municipal-demo.js')).demoBoard(typed);
      const {data,error}=await client.rpc('municipal_board',{p_typed:typed}).abortSignal(controller.signal);
      if(error||!Array.isArray(data))throw Error();
      return data;
    }
    read().then(rows=>{if(!controller.signal.aborted)setData(rows);})
      .catch(()=>{if(!controller.signal.aborted)setData(false);});
    return ()=>controller.abort();
  },[typed,client,user?.id,retry]);
  return {data,reload:()=>refresh(n=>n+1)};
}
function RaceBoard({initial,onClose}){
  const [typed,select]=useState(initial);
  const {locale}=useLocale(),en=locale==='en';
  const {profile}=useAccount();
  const {data,reload}=useBoard(typed);
  const mine=data&&data.find(r=>r.is_you);
  return <Modal className="race-board" title={en?'Portugal municipalities':'Concelhos de Portugal'}
    kicker={(demo?'DEMO / ':'')+(en?'ALL-TIME LEADERBOARD':'CLASSIFICAÇÃO DE SEMPRE')} onClose={onClose}>
    <div className="race-switch">{[false,true].map(t=><button type="button" key={String(t)} aria-pressed={t===typed} onClick={()=>select(t)}>
      {t?(en?'Type':'Escrever'):(en?'Find':'Encontrar')}</button>)}</div>
    <p>{en?'Most correct answers first. Fastest time breaks ties.':'Mais acertos primeiro. Em caso de empate, ganha o melhor tempo.'}</p>
    {mine&&<div className="race-own"><span>{en?'Your best':'O teu melhor'}</span><b>#{mine.position}</b><span>{mine.hits}/308</span><strong>{raceTime(mine.elapsed_ms)}</strong></div>}
    {data?.length ? <div className="race-scroll" tabIndex={0}><table>
      <thead><tr><th>#</th><th>{en?'Player':'Jogador'}</th><th>{en?'Correct':'Acertos'}</th><th>{en?'Time':'Tempo'}</th></tr></thead>
      <tbody>{data.map(r=><tr key={r.position} className={r.is_you?'is-you':''}>
        <td>{r.position}</td><th scope="row"><div><Avatar size={28} frame={cosmeticFor('frame',r.frame).color} src={r.is_you&&!demo?profile?.avatar_url:null}/><span translate="no">{r.display_name}</span></div></th>
        <td>{r.hits}</td><td>{raceTime(r.elapsed_ms)}</td></tr>)}</tbody>
    </table></div>:<p role="status">{data===null?(en?'Loading…':'A carregar…'):data===false?(en?'Leaderboard unavailable.':'Classificação indisponível.'):(en?'No completed runs yet.':'Ainda não há partidas concluídas.')}</p>}
    {data===false&&<button className="secondary-button" onClick={reload}>{en?'Retry':'Tentar novamente'}</button>}
  </Modal>;
}
export function BoardButton({typed,children}){
  const [open,setOpen]=useState(false);
  const {locale}=useLocale();
  return <><button type="button" className="race-link" onClick={()=>setOpen(true)}><Icon name="trophy" size={16}/>{children||(locale==='en'?'Leaderboard':'Classificação')}<Icon name="arrow" size={13}/></button>
    {open&&<RaceBoard initial={typed} onClose={()=>setOpen(false)}/>}</>;
}
export function MunicipalOptions({typed,onLogin,onStart,children}){
  const [ranked,choose]=useState(false);
  const {user}=useAccount();
  const {locale}=useLocale(),en=locale==='en';
  if(!competitionEnabled)return children;
  const allowed=demo||user;
  return <>
    <div className="race-switch"><button aria-pressed={!ranked} onClick={()=>choose(false)}>Normal</button>
      <button aria-pressed={ranked} onClick={()=>choose(true)}>{en?'Competitive':'Competitivo'}</button></div>
    {ranked?<div className="race-rules">
      <strong>{en?'308 municipalities · One sitting':'308 concelhos · Sem pausas'}</strong>
      <p>{en?'Most correct answers wins. Time breaks ties.':'Ganha quem acertar mais. O tempo desempata.'} {typed?(en?'No suggestions or green hints.':'Sem sugestões nem pistas a verde.'):(en?'No green hints.':'Sem pistas a verde.')}</p>
      <p>{en?'Leaving or switching tabs turns this into a normal game.':'Sair ou trocar de separador passa a partida para normal.'}</p>
      <BoardButton typed={typed}/>
      <div className="card-actions"><button className="start-button" onClick={allowed?onStart:onLogin}>
        {!allowed?(en?'SIGN IN TO PLAY':'ENTRAR PARA JOGAR'):demo?(en?'COMPETE · DEMO':'COMPETIR · DEMO'):(en?'COMPETE':'COMPETIR')} <Icon name="arrow" size={15}/></button></div>
    </div>:<><BoardButton typed={typed}/>{children}</>}
  </>;
}
function PersonalBest({typed}){
  const {data}=useBoard(typed);
  const {locale}=useLocale(),en=locale==='en';
  const me=data&&data.find(r=>r.is_you);
  return <BoardButton typed={typed}><span>{typed?(en?'Type':'Escrever'):(en?'Find':'Encontrar')}</span>
    <small>{me?'#'+me.position+' · '+me.hits+'/308 · '+raceTime(me.elapsed_ms):data===null?'…':data===false?(en?'Unavailable':'Indisponível'):(en?'No time yet':'Sem tempo')}</small></BoardButton>;
}
export function RaceProfile(){
  const {locale}=useLocale(),{user}=useAccount();
  if(!competitionEnabled || (!user&&!demo))return null;
  return <section className="race-profile"><h3>{locale==='en'?'Municipalities · All time':'Concelhos · Classificação de sempre'}</h3>
    <PersonalBest typed={false}/><PersonalBest typed/></section>;
}
export function RaceClock({start,frozen}){
  const {locale}=useLocale();
  const [time,setTime]=useState(0);
  useEffect(()=>{
    if(frozen!=null)return;
    const tick=()=>setTime(performance.now()-start);
    tick();
    const id=setInterval(tick,200);
    return ()=>clearInterval(id);
  },[start,frozen]);
  return <div className="race-clock"><span>{locale==='en'?'TIME':'TEMPO'}</span><strong role="timer">{raceTime(frozen??time,false)}</strong></div>;
}
export function RaceSummary({race,typed,hits,streak}){
  const {locale}=useLocale(),en=locale==='en';
  const [message,setMessage]=useState('');
  const r=race.receipt;
  async function share(){
    const text='GeoKiwi · '+(en?'Portugal municipalities':'Concelhos de Portugal')+' · '+(typed?(en?'Type':'Escrever'):(en?'Find':'Encontrar'))+'\n'+r.hits+'/308 · '+raceTime(r.elapsed_ms)+'\nhttps://geokiwi.pt/';
    try{
      if(navigator.share)await navigator.share({text});
      else {await navigator.clipboard.writeText(text);setMessage(en?'Copied!':'Copiado!');}
    }catch(error){if(error.name!=='AbortError')setMessage(text);}
  }
  return <section className="race-summary">
    <div className="race-own"><div>{en?'Correct':'Acertos'}<strong>{r?.hits??hits}<small>/308</small></strong></div>
    <div className="results-score">{en?'Time':'Tempo'}<strong>{r?raceTime(r.elapsed_ms):race.phase==='sending'?'…':'—'}</strong>
    {r?.record&&<span className="results-record-stamp">{en?'NEW BEST':'NOVO RECORDE'}</span>}</div></div>
    <p role="status">{r?(en?'Your all-time rank #':'A tua posição de sempre #')+r.position:
      race.phase==='sending'?(en?'Checking result…':'A validar resultado…'):(en?'Not ranked. Could not validate the run.':'Sem classificação. Não foi possível validar a partida.')}</p>
    <small>{en?'Best streak':'Melhor sequência'} · {streak}</small>
    {r?.gain>0&&<p>{(r.gain/1000).toFixed(2)} s {en?'faster':'mais rápido'}</p>}
    <div className="race-tools"><BoardButton typed={typed}/>{r&&<button className="race-link" onClick={share}>{en?'Share':'Partilhar'} <Icon name="arrow" size={14}/></button>}</div>
    {message&&<p role="status">{message}</p>}
  </section>;
}
