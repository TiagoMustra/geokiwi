import { useBoard } from './useBoard.js';
import { shownTier, unlockedTier } from '../lib/municipal-badges.js';
import MunicipalEmblem from './MunicipalEmblem.jsx';
import {createContext,useContext,useEffect,useRef,useState} from 'react';
import {useAccount} from '../auth/AccountProvider.jsx';
import {useLocale} from '../i18n/LocaleContext.jsx';
import {raceTime} from '../lib/municipal-race.js';
import {demo} from './useMunicipalRace.js';
import {Icon} from './Icon.jsx';

import '../municipal.css';

export const BoardNavigation = createContext(null);

export function BoardButton({typed,children}){
  const openBoard=useContext(BoardNavigation);
  const {locale}=useLocale();
  return <button type="button" className="race-link" onClick={()=>openBoard(typed)}>
    <Icon name="trophy" size={16}/>{children||(locale==='en'?'Leaderboard':'Classificação')}<Icon name="arrow" size={13}/>
  </button>;
}
function RaceRules({typed}){
  const {locale}=useLocale(),en=locale==='en';
  return <div className="race-rules">
      <strong>{en?'308 municipalities · One sitting':'308 concelhos · Sem pausas'}</strong>
      <p>{en?'No green hints.':'Sem pistas a verde.'} {typed && (en?'Name suggestions are optional.':'As sugestões de nomes são opcionais.')}</p>
      <p>{en?'Leaving or switching tabs turns this into a normal game.':'Sair ou trocar de separador passa a partida para normal.'}</p>
      {!demo && <p>{en?'Your name, public photo, kiwi and competitive results will be public.':'O nome, a foto pública, o kiwi e os resultados competitivos ficam visíveis a todos.'}</p>}
  </div>;
}
export function MunicipalOptions({typed,onLogin,onStart,children,initiallyRanked=false}){
  const [ranked,choose]=useState(initiallyRanked);
  const competitiveButton=useRef(null);
  useEffect(()=>{
    if (!initiallyRanked) return;
    const frame=requestAnimationFrame(()=>{
      const button=competitiveButton.current;
      const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
      button.focus({preventScroll:true});
      button.closest('article').scrollIntoView({block:'center',behavior:reduced?'instant':'smooth'});
    });
    return ()=>cancelAnimationFrame(frame);
  },[initiallyRanked]);
  const {user}=useAccount();
  const {locale}=useLocale(),en=locale==='en';
  const allowed=demo||user;
  return <>
    <div className="race-switch"><button aria-pressed={!ranked} onClick={()=>choose(false)}>Normal</button>
      <button ref={competitiveButton} aria-pressed={ranked} onClick={()=>choose(true)}>{en?'Competitive':'Competitivo'}</button></div>
    {ranked?<>
      <RaceRules typed={typed}/>
      <div className="card-actions"><button className="start-button" onClick={allowed?onStart:onLogin}>
        {!allowed?(en?'SIGN IN TO PLAY':'ENTRAR PARA JOGAR'):demo?(en?'COMPETE · DEMO':'COMPETIR · DEMO'):(en?'COMPETE':'COMPETIR')} <Icon name="arrow" size={15}/></button></div>
    </>:children}
  </>;
}
function PersonalBest({typed}){
  const {data}=useBoard(typed);
  const {locale}=useLocale(),en=locale==='en';
  const me=data&&data.find(r=>r.is_you);
  return <BoardButton typed={typed}><span>{typed?(en?'Type':'Escrever'):(en?'Find':'Encontrar')}</span>
    {me && <MunicipalEmblem typed={typed} tier={shownTier(me)} size={28}/>}<small>{me?'#'+me.position+' · '+me.hits+'/308 · '+raceTime(me.elapsed_ms):data===null?'…':data===false?(en?'Unavailable':'Indisponível'):(en?'No time yet':'Sem tempo')}</small></BoardButton>;
}
export function RaceProfile(){
  const {locale}=useLocale(),{user}=useAccount();
  if(!user&&!demo)return null;
  return <section className="race-profile"><h3>{locale==='en'?'Municipalities · Personal bests':'Concelhos · Recordes pessoais'}</h3>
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
    {unlockedTier(r)>0 && <p className="perfect-map"><MunicipalEmblem typed={typed} tier={unlockedTier(r)} size={52}/>{en?'Perfect map':'Mapa perfeito'} · 308/308</p>}
    <small>{en?'Best streak' :'Melhor sequência'} · {streak}</small>
    {r?.gain>0&&<p>{(r.gain/1000).toFixed(2)} s {en?'faster':'mais rápido'}</p>}
    <div className="race-tools"><BoardButton typed={typed}/>{r&&<button className="race-link" onClick={share}>{en?'Share':'Partilhar'} <Icon name="arrow" size={14}/></button>}</div>
    {message&&<p role="status">{message}</p>}
  </section>;
}
