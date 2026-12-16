import Modal from './Modal.jsx';
import {rankedMode,rankedModes,boardLabel} from '../lib/ranked-modes.js';
import { useBoard } from './useBoard.js';
import { shownTier, unlockedTier } from '../lib/municipal-badges.js';
import MunicipalEmblem from './MunicipalEmblem.jsx';
import {createContext,useContext,useEffect,useRef,useState} from 'react';
import {useAccount} from '../auth/AccountProvider.jsx';
import {useLocale} from '../i18n/LocaleContext.jsx';
import {boardAvailable,extraRankings,raceTime} from '../lib/municipal-race.js';
import {demo} from './useMunicipalRace.js';
import {Icon} from './Icon.jsx';

import '../municipal.css';

export const BoardNavigation = createContext(null);

export function BoardButton({mode,children}){
  const openBoard=useContext(BoardNavigation);
  const {locale}=useLocale();
  return <button type="button" className="race-link" onClick={()=>openBoard(mode)}>
    <Icon name="trophy" size={16}/>{children||(locale==='en'?'Leaderboard':'Classificação')}<Icon name="arrow" size={13}/>
  </button>;
}
function RacePreview({mode,active}){
  const {size,municipal}=rankedMode(mode);
  const {locale}=useLocale(),en=locale==='en';
  const {data}=useBoard(mode,active);
  const mine=data && data.find(row=>row.is_you);
  const unit=municipal?(en?'municipalities':'concelhos'):size===50?(en?'states':'estados'):(en?'countries':'países');
  const podium=data && data.filter(row=>row.position<=3);
  return <section className="race-preview">
    <div className="race-caption">
      <strong>{size} {unit}</strong>
      <span>{en?'One sitting':'Sem pausas'}</span>
    </div>
    <div className="race-positions">
      {!data ? <p role="status">{data===null?(en?'Loading standings…':'A carregar classificação…'):(en?'Standings unavailable':'Classificação indisponível')}</p>
        : !data.length ? <p>{en?'Be the first on the podium.':'Sê o primeiro a subir ao pódio.'}</p>
        : <ol aria-label={en?'Podium':'Pódio'}>
          {podium.map(row=><li key={row.position} className={'rank-'+row.position}>
            <b>#{row.position}</b><span translate="no" title={row.display_name}>{row.display_name}</span>
            <span>{row.hits}/{size}</span><time>{raceTime(row.elapsed_ms)}</time>
          </li>)}
        </ol>}
      {data && (mine ? <div className="race-mine">
        <b>#{mine.position}</b><strong>{en?'You':'Tu'}</strong>
        <span>{mine.hits}/{size}</span><time>{raceTime(mine.elapsed_ms)}</time>
      </div> : data.length>0 && <p>{en?'Finish a run to earn your rank.':'Termina uma partida para entrares na classificação.'}</p>)}
    </div>
    {!demo && <small>{en?'Your name, photo, kiwi and results will be public.':'O teu nome, foto, kiwi e resultados ficam públicos.'}</small>}
  </section>;
}
export function MunicipalOptions({mode,onLogin,onStart,children,initiallyRanked=false}){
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
  if(!boardAvailable(rankedMode(mode)))return children;
  const allowed=demo||user;
  return <>
    <button className="race-switch" type="button" ref={competitiveButton}
      role="switch" aria-checked={ranked} onClick={()=>choose(value=>!value)}>
      {en?'Competitive':'Competitivo'}<span aria-hidden="true" />
    </button>
    <div className="game-options">
      <div className="game-options-panel" aria-hidden={ranked}>{children}</div>
      <div className="game-options-panel" aria-hidden={!ranked}>
        <RacePreview mode={mode} active={ranked}/>
        <div className="card-actions race-actions">
          <button className="start-button" onClick={allowed?onStart:onLogin}>
            {!allowed?(en?'SIGN IN TO PLAY':'ENTRAR PARA JOGAR'):demo?(en?'COMPETE · DEMO':'COMPETIR · DEMO'):(en?'COMPETE':'COMPETIR')} <Icon name="arrow" size={15}/>
          </button>
          <details key={String(ranked)}>
            <summary>{en?'Competition rules':'Regras da competição'}</summary>
            <p>{en?'Leaving or switching tabs ends your ranked attempt. Correct answers are not marked in green.':'Sair ou trocar de separador invalida a classificação. Os acertos não ficam a verde.'}</p>
          </details>
        </div>
      </div>
    </div>
  </>;
}
function PersonalBest({mode,data}){
  const {typed,municipal,size}=mode;
  const {locale}=useLocale(),en=locale==='en';
  const me=data&&data.find(r=>r.is_you && (municipal||r.mode===mode.id));
  return <BoardButton mode={mode.id}><span>{typed?(en?'Type':'Escrever'):(en?'Find':'Encontrar')}</span>
    {me && <MunicipalEmblem mode={mode} tier={shownTier(me,mode)} size={28}/>}<small>{me?'#'+me.position+' · '+me.hits+'/'+size+' · '+raceTime(me.elapsed_ms):data===null?'…':data===false?(en?'Unavailable':'Indisponível'):(en?'No time yet':'Sem tempo')}</small></BoardButton>;
}
export function RaceProfile(){
  const {locale}=useLocale(),{user}=useAccount();
  if(!user&&!demo)return null;
  return <PersonalRecords locale={locale}/>;
}
function PersonalRecords({locale}){
  const [family,setFamily]=useState(5);
  const find=useBoard(5),type=useBoard(11),others=useBoard(0,extraRankings);
  const mode=rankedMode(family);
  return <section className="race-profile">
    <div className="race-best-heading"><h3>{locale==='en'?'Personal bests':'Recordes pessoais'}</h3>
      {extraRankings ? <select aria-label={locale==='en'?'Competitive game':'Jogo competitivo'} value={family} onChange={e=>setFamily(Number(e.target.value))}>
        {rankedModes.filter(m=>!m.typed).map(m=><option key={m.id} value={m.id}>{m[locale]}</option>)}
      </select> : <span>{mode[locale]}</span>}
    </div>
    <PersonalBest mode={mode} data={mode.municipal?find.data:others.data}/>
    <PersonalBest mode={rankedMode(mode.other)} data={mode.municipal?type.data:others.data}/>
  </section>;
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
  const mode=rankedMode(race.mode);
  async function share(){
    const text='GeoKiwi · '+boardLabel(mode,en)+'\n'+r.hits+'/'+mode.size+' · '+raceTime(r.elapsed_ms)+'\nhttps://geokiwi.pt/';
    try{
      if(navigator.share)await navigator.share({text});
      else {await navigator.clipboard.writeText(text);setMessage(en?'Copied!':'Copiado!');}
    }catch(error){if(error.name!=='AbortError')setMessage(text);}
  }
  return <section className="race-summary">
    <div className="race-own"><div>{en?'Correct':'Acertos'}<strong>{r?.hits??hits}<small>/{mode.size}</small></strong></div>
    <div className="results-score">{en?'Time':'Tempo'}<strong>{r?raceTime(r.elapsed_ms):race.phase==='sending'?'…':'—'}</strong>
    {r?.record&&<span className="results-record-stamp">{en?'NEW BEST':'NOVO RECORDE'}</span>}</div></div>
    <p role="status">{r?(en?'Your all-time rank #':'A tua posição de sempre #')+r.position:
      race.phase==='sending'?(en?'Checking result…':'A validar resultado…'):(en?'Not ranked. Could not validate the run.':'Sem classificação. Não foi possível validar a partida.')}</p>
    {unlockedTier(r,mode)>0 && <p className="perfect-map"><MunicipalEmblem mode={mode} tier={unlockedTier(r,mode)} size={52}/>{en?'Perfect map':'Mapa perfeito'} · {mode.size}/{mode.size}</p>}
    <small>{en?'Best streak' :'Melhor sequência'} · {streak}</small>
    {r?.gain>0&&<p>{(r.gain/1000).toFixed(2)} s {en?'faster':'mais rápido'}</p>}
    <div className="race-tools"><BoardButton mode={mode.id}/>{r&&<button className="race-link" onClick={share}>{en?'Share':'Partilhar'} <Icon name="arrow" size={14}/></button>}</div>
    {message&&<p role="status">{message}</p>}
  </section>;
}

export function RaceOverlay({canSave,race,leaving,setLeaving,onExit,onRaceRestart}){
  const {locale}=useLocale(),en=locale==='en';
  const locked=race.locked;
  const [notice,setNotice]=useState(false);
  useEffect(()=>{
    if(race.phase!=='interrupted')return;
    function show(){
      if(document.hidden)return;
      setNotice(true);
      document.removeEventListener('visibilitychange',show);
      timer=setTimeout(()=>setNotice(false),4000);
    }
    let timer;
    document.addEventListener('visibilitychange',show);
    show();
    return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',show);};
  },[race.phase]);
  return <>
    {locked && <div className="race-count" role="status">
      <Icon name="trophy" size={26}/>
      {race.phase==='error'?<><p>{en?'Could not start the competition. Check your connection.':'Não foi possível iniciar a competição. Verifica a ligação.'}</p>
        <button className="secondary-button" onClick={onRaceRestart}>{en?'Retry':'Tentar de novo'}</button></>:
        <><span>{demo?'DEMO · ':''}{en?'COMPETITIVE':'COMPETITIVO'}</span><strong key={race.count}>{race.count||'…'}</strong></>}
      <button className="secondary-button" onClick={onExit}>{en?'Back':'Voltar'}</button>
    </div>}
    {notice && race.phase==='interrupted' && <div role="status" className="race-interrupted">{en?'Interrupted · Now playing unranked':'Partida interrompida · Agora sem classificação'}</div>}
    {leaving && <Modal title={en?'Leave competition?':'Sair da competição?'} onClose={()=>setLeaving(false)}>
      <p>{!canSave ? (en?'Your normal game is safe. This attempt will end without a ranking.':'A partida normal continua guardada. Esta tentativa termina sem classificação.') : en?'You can resume later, but the result won’t count for the leaderboard.':'Podes retomar mais tarde, mas o resultado deixa de contar para a classificação.'}</p>
      <div className="modal-actions"><button className="primary-button" onClick={()=>setLeaving(false)}>CONTINUAR</button>
      <button className="secondary-button danger-button" onClick={()=>{race.interrupt();onExit();}}>{!canSave ? (en?'Exit':'Sair') : en?'Save and exit':'Guardar e sair'}</button></div>
    </Modal>}
  </>;
}
