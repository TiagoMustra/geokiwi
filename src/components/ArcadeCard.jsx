import {useState,useRef,useEffect} from 'react';
import {useAccount} from '../auth/AccountProvider.jsx';
import {useLocale} from '../i18n/LocaleContext.jsx';
import {boardAvailable,demo} from '../lib/municipal-race.js';
import {rankedMode} from '../lib/ranked-modes.js';
import {REGIONS,getPool} from '../data/index.js';
import {toggleRegion,regionIncludes} from '../lib/regions.js';
import {translate} from '../i18n/locale.js';
import {cardNight} from './arcade-art.js';
import ArcadeHeading from './ArcadeHeading.jsx';
import Modal from './Modal.jsx';
import {Icon} from './Icon.jsx';

const regionOptions = [...REGIONS.filter(r=>r.id!=='mundo'), REGIONS.find(r=>r.id==='mundo')];

function ContinentGrid({region,hasSave,onChange,ranked,title}) {
  const {locale}=useLocale(), en=locale==='en';
  const world=ranked || region==='mundo';
  return <div className="scope-regions" role="group" aria-label={title}>
    {regionOptions.map(r=>{
      const global=r.id==='mundo';
      const saved=!ranked && hasSave(r.id);
      const label=global?(en?'World':'Mundo'):translate(r.name,locale);
      return <button type="button" key={r.id} disabled={ranked}
        aria-pressed={world?global:regionIncludes(region,r.id)}
        aria-label={saved?label+(en?' · Saved game':' · Partida guardada'):label}
        onClick={()=>onChange(global?'mundo':toggleRegion(region,r.id))}>
        {label}{saved&&<Icon name="save" size={11}/>}
      </button>;
    })}
  </div>;
}

export default function GameCard({mode,title,scope,continents,record,children,
  saved,legacy,disabled=false,onResume,onResumeLegacy,onStart,initiallyRanked,onLogin,onCompete}) {
  const {locale}=useLocale(), en=locale==='en';
  const {user}=useAccount();
  const config=rankedMode(mode);
  const eligible=config && boardAvailable(config);
  const [ranked,choose]=useState(Boolean(eligible && initiallyRanked));
  const [open,show]=useState(false);
  const [rules,explain]=useState(false);
  const trigger=useRef(null),switchRef=useRef(null);
  const run=saved||legacy;
  useEffect(()=>{
    if(!initiallyRanked || !switchRef.current)return;
    const frame=requestAnimationFrame(()=>{
      switchRef.current.focus({preventScroll:true});
      switchRef.current.closest('article').scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    });
    return ()=>cancelAnimationFrame(frame);
  },[initiallyRanked]);
  const full=config?.municipal?(en?'All Portugal':'Portugal inteiro'):config?.size===50?(en?'United States':'Estados Unidos'):(en?'World':'Mundo');
  const login=ranked&&!demo&&!user;
  const action=ranked?(login?onLogin:onCompete):saved?onResume:legacy?onResumeLegacy:onStart;
  return <article className="arcade-card" style={{'--night-card':cardNight(mode)}} aria-labelledby={`mode-title-${mode}`}
    onKeyDown={event=>{if(open && event.key==='Escape' && !event.target.closest('dialog')){show(false);trigger.current.focus();}}}>
    <ArcadeHeading mode={mode} title={title} size={eligible?config.size:null} open={open}/>
    <div className="arcade-scope">
      {ranked || continents ? <span aria-live="polite">{ranked?`${full} · ${config.size}`:
        `${en?'Continents':'Continentes'} · ${getPool(continents.region,continents.territories).length}`}</span> : scope}
      {eligible&&<button ref={trigger} className="arcade-rank" aria-expanded={open} aria-controls={`ranking-${mode}`} onClick={()=>show(!open)}>
        <Icon name="trophy" size={16}/>{open?(en?'Close':'Fechar'):'Ranking'}
      </button>}
    </div>
    {continents&&<ContinentGrid {...continents} ranked={ranked} title={title}/>}
    <div className="arcade-progress">
      {ranked?<><span>{en?'One sitting':'Sem pausas'}</span><button onClick={()=>explain(true)}>{en?'Competition rules':'Regras da competição'}</button></>
        :run?<><span>{!saved&&legacy?(en?'Old save · ':'Partida antiga · '):''}{run.answers.length}/{run.queue.length} {en?'saved':'guardados'}</span>
          <button className="new-run-button" onClick={onStart}>{en?'Start new game':'Começar novo jogo'}</button></>
        :<span>{en?'Best score':'Recorde'} <b>{String(record||0).padStart(4,'0')}</b></span>}
    </div>
    {!ranked&&saved&&legacy&&<button onClick={onResumeLegacy}>{en?'Resume old game':'Retomar partida antiga'} · {legacy.answers.length}/{legacy.queue.length}</button>}
    {eligible?<button ref={switchRef} className="race-switch" role="switch" aria-checked={ranked} onClick={()=>choose(!ranked)}>
      {en?'Competitive':'Competitivo'}<span aria-hidden="true"/>
    </button>:children}
    <button className="start-button" data-competitive={ranked} disabled={!ranked&&disabled} onClick={action}>
      {login?(en?'Sign in to play':'Entrar para jogar'):ranked?(en?'Compete':'Competir')+(demo?' · DEMO':''):run?(en?'Resume game':'Retomar partida'):(en?'Play':'Jogar')}
      <Icon name={!ranked&&run?'play':'arrow'} size={15}/>
    </button>
    {rules&&<Modal title={en?'Competition rules':'Regras da competição'} onClose={()=>explain(false)}>
      {mode===13 ? <p>{en
        ? 'Find all 197 countries without borders. Answers leave no marks on the map. Leaving or switching tabs ends your ranked attempt.'
        : 'Encontra os 197 países sem fronteiras. As respostas não deixam marcas no mapa. Sair ou trocar de separador invalida a classificação.'}</p>
        : <p>{en?'Leaving or switching tabs ends your ranked attempt. Correct answers are not marked in green.':'Sair ou trocar de separador invalida a classificação. Os acertos não ficam a verde.'}</p>}
      <p>{en?'Your name, photo, kiwi and results will be public.':'O teu nome, foto, kiwi e resultados ficam públicos.'}</p>
    </Modal>}
  </article>;
}
