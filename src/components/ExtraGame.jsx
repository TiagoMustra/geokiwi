import {RaceClock, RaceSummary} from './MunicipalCompetition.jsx';
import {useMunicipalRace, demo} from './useMunicipalRace.js';
import {FEEDBACK_MS} from '../lib/municipal-race.js';
import { useAnswerDock, compactPlayViewport } from './useAnswerDock.js';
import { PointsBurst, EarnedPoints } from './PointsFeedback.jsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import municipalities from '../data/municipios-index.json';
import { districts as districtNames, islandRegions } from '../data/districts.js';
import { features, getPool } from '../data/index.js';
import { makeQueue, longestCorrectStreak, feedbackDuration, normalizeAnswer, POINTS } from '../lib/game.js';
import { capitalDistance, scoreCapitalGuess, migrateCapitalGame, readExtra, writeExtra, removeExtra, readExtraRecord, readCapitalRecord, saveExtraRecord, extraScope, extraQueueIds, loadMunicipalityFeatures } from '../lib/extra-game.js';
import { Icon, KiwiMark } from './Icon.jsx';
import SuggestionsControl from './SuggestionsControl.jsx';
import KeepCorrectControl, { MapSwitch } from './KeepCorrectControl.jsx';
import Modal from './Modal.jsx';
import SubdivisionMap from './SubdivisionMap.jsx';
import ProximityMap from './ProximityMap.jsx';
import PlayScore from './PlayScore.jsx';
import SuggestionInput from './SuggestionInput.jsx';
import { getSubdivisionSuggestions } from '../lib/suggestions.js';
import PlayControls from './PlayControls.jsx';
import ResultsScreen from './ResultsScreen.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';

const titles = { municipios: 'Concelhos de Portugal', estados: 'Estados dos EUA', capitais: 'Aproximação de capitais' };
const typedTitles = { municipios: 'Escreve o concelho', estados: 'Escreve o estado' };
const typedPrompts = {
  municipios: { instruction: 'NOME DO CONCELHO', label: 'Nome do concelho', question: 'Que concelho é este?' },
  estados: { instruction: 'NOME DO ESTADO', label: 'Nome do estado', question: 'Que estado é este?' },
};
const initial = (ids, keepCorrect, practice = false) => ({ queue: makeQueue(ids, 1), answers: [], index: 0, score: 0, keepCorrect, usedMapHints: keepCorrect, practice, scoringVersion: 2, finished: false });
function validSaved(saved, ids) {
  if (!saved || !Array.isArray(saved.queue) || !saved.queue.length || !Array.isArray(saved.answers) || !Number.isInteger(saved.index) || saved.index < 0 || saved.index >= saved.queue.length || ![saved.index,saved.index+1].includes(saved.answers.length)) return false;
  return new Set(saved.queue).size === saved.queue.length && saved.queue.every(id => ids.includes(id)) && (saved.practice || saved.queue.length === ids.length);
}
export default function ExtraGame({ config, onRaceRestart, onExit, keepCorrectInitial = true, suggestionsEnabled = true, onSuggestionsChange }) {
  const [settings, setSettings] = useState(false);
  const {countryName,capitalName,locale}=useLocale();
  const en=locale==='en';
  const [leaving,setLeaving]=useState(false);
  const [training,setTraining]=useState(false);
  const [showTime,setShowTime]=useState(false);
  const [normalStart,setNormalStart]=useState(null);
  const { kind, region = 'mundo', includeTerritories = false, resume = false, districts: districtSelection = null, typed = false } = config;
  const [data, setData] = useState(null), [game, setGame] = useState(null), [error, setError] = useState('');
  const [districtLines, setDistrictLines] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [input, setInput] = useState('');
  const inputRef = useRef(null);
  const isCapital = kind === 'capitais';
  const isMunicipal = kind === 'municipios';
  const competitive = isMunicipal && config.competitive && !resume && !districtSelection && !training;
  const raceIds=useMemo(()=>competitive && data ? data.map(item=>String(item.id)) : null,[competitive,data]);
  const race=useMunicipalRace(competitive,typed,raceIds,setGame);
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
  const locked=competitive && race.locked;
  const ranked=competitive && race.ranked;
  const hints=suggestionsEnabled && !ranked;
  const screenRef = useAnswerDock(typed && Boolean(game) && !game.finished);
  const typedPrompt = typed ? typedPrompts[kind] : null;
  const suggestionPool = useMemo(() => {
    if (!typed) return [];
    if (isMunicipal) return municipalities;
    return (data || []).map(({ id, properties }) => ({ id, label: properties.name }));
  }, [data, isMunicipal, typed]);
  const trainingDistricts = isMunicipal && Boolean(districtSelection?.length);
  const saveRegion = extraScope(kind, region, includeTerritories, districtSelection, typed);
  const recordScope = isCapital ? `${saveRegion}:sem-verde:v2` : `${saveRegion}:${game?.usedMapHints ? 'normal' : 'dificil'}`;
  useEffect(() => {
    let active = true;
    const json = url => fetch(url).then(r => { if (!r.ok) throw Error('mapa indisponível'); return r.json(); });
    const itemsRequest = isCapital ? getPool(region, includeTerritories) : isMunicipal
      ? loadMunicipalityFeatures() : json(`/maps/${kind}.json`).then(map => map.features);
    const linesRequest = isMunicipal ? json('/maps/distritos.json') : null;
    Promise.all([itemsRequest, linesRequest]).then(([items, lines]) => {
      if (!active) return;
      const ids = extraQueueIds(kind, items, districtSelection);
      if (!ids.length) { setError('Não foi possível encontrar concelhos nas zonas selecionadas.'); return; }
      let saved = resume && readExtra(kind, saveRegion);
      if (isCapital && saved && saved.scoringVersion !== 2 && validSaved(saved, ids)) {
        saved = migrateCapitalGame(saved, items, features);
      }
      setNormalStart(performance.now()); setDistrictLines(lines); setData(items); setGame(validSaved(saved, ids) ? saved : initial(ids, keepCorrectInitial));
    }).catch(() => { if (active) setError('Não foi possível carregar o mapa. Verifica a ligação e tenta novamente.'); });
    return () => { active = false; };
  }, [kind, region, includeTerritories, resume, districtSelection]);
  useEffect(() => { if (!game || locked || (competitive && !game.answers.length)) return; if (game.finished) { removeExtra(kind,saveRegion); if (!game.practice && !ranked) saveExtraRecord(kind, recordScope, game.score); } else writeExtra(kind, saveRegion, game); }, [game,kind,saveRegion,recordScope,locked,ranked,competitive]);
  const lookup = useMemo(() => Object.fromEntries((data || []).map(x => [String(x.id),x])),[data]);
  // Keep the map selection independent of a shorter queue used to practise mistakes.
  const playableIds = useMemo(() => trainingDistricts ? extraQueueIds(kind, data || [], districtSelection) : null,
    [trainingDistricts, kind, data, districtSelection]);
  const target = game && lookup[game.queue[game.index]];
  const result = game?.answers[game.index];
  const targetName = isMunicipal && target ? municipalities.find(item => item.id === String(target.id))?.label || target.properties.name : target?.properties?.name;
  useEffect(() => {
    if (!result || settings || confirm || leaving || game.finished) return;
    let duration = feedbackDuration(result);
    if (isCapital && result.correct) duration = 2600;
    if (typed && !result.correct) duration = 1500;
    else if (!isCapital && !result.correct) duration = 2000; // Two cycles of reveal-subdivision in play.css.
    if (ranked) duration=FEEDBACK_MS;
    const timer = setTimeout(() => {
      if (game.index + 1 < game.queue.length) {
        setGame(g => ({ ...g, index: g.index + 1 }));
        return;
      }
      const previousBest = isCapital ? readCapitalRecord(saveRegion) : readExtraRecord(kind, recordScope);
      const newRecord = !game.practice && game.score > previousBest;
      setGame(g => ({ ...g, finished: true, newRecord }));
    }, duration);
    return () => clearTimeout(timer);
  }, [result, settings, confirm, leaving, ranked, isCapital, typed, game, kind, recordScope, saveRegion]);
  const round = game?.index;
  const acceptingInput = !locked && !leaving && typed && Boolean(target) && !game.finished && !result && !confirm && !settings;
  useEffect(() => { setInput(''); }, [round]);
  useEffect(() => {
    if (acceptingInput && !window.matchMedia(compactPlayViewport).matches) inputRef.current?.focus({ preventScroll: true });
  }, [acceptingInput, round]);

  if (error) return <main className="results-page"><p>{error}</p><button className="secondary-button" onClick={onExit}>VOLTAR AO MENU</button></main>;
  if (!game || !target) return <main className="results-page"><p>A preparar o mapa…</p></main>;
  const answer = (value, clickedCountryId = null) => {
    if (result || game.finished || confirm || locked || leaving || settings) return;
    if (typed) {
      const normalized = value === null ? null : normalizeAnswer(value);
      if (normalized === '') return;
      race.answer(game.index,value);
      // The catalogue adds a region to the two Lagoas to distinguish suggestions.
      const correct = normalized === normalizeAnswer(targetName) ||
        (isMunicipal && normalized === normalizeAnswer(targetName.split(' (')[0]));
      setGame(g => g.answers.length > g.index ? g : {
        ...g,
        score: g.score + (correct ? POINTS : 0),
        answers: [...g.answers, { id: String(target.id), value, correct, skipped: value === null }],
      });
      return;
    }
    if (!isCapital && (!lookup[String(value)] || playableIds && !playableIds.includes(String(value)))) return;
    if (isCapital) {
      const distance=capitalDistance(value,target.coordenadas_capital);
      const {points, inCountry, correct}=scoreCapitalGuess(distance,clickedCountryId,target.id);
      setGame(g => g.answers.length > g.index ? g : {...g,score:g.score+points,answers:[...g.answers,{id:target.id,guess:value,distance,points,inCountry,clickedCountryId,correct}]});
    } else {
      race.answer(game.index,value);
      const correct=value===String(target.id);
      setGame(g => g.answers.length > g.index ? g : {...g,score:g.score+(correct?POINTS:0),answers:[...g.answers,{id:String(target.id),value,correct}]});
    }
  };
  const correct=game.answers.filter(a=>a.correct).map(a=>String(a.id));
  const wrong=game.answers.filter(a=>!a.correct).map(a=>String(a.id));
  const streak = game.answers.reduce((count, answer) => answer.correct ? count + 1 : 0, 0);
  const earnedPoints = isCapital ? result?.points ?? 0 : result?.correct ? POINTS : 0;
  const flash=result && !isCapital ? {id:typed ? String(target.id) : result.value,targetId:String(target.id),correct:result.correct} : null;
  const reviewPoints=isCapital&&game.finished?game.answers.map(a=>({coordinates:lookup[a.id].coordenadas_capital,correct:a.correct,label:`${capitalName(lookup[a.id])} · ${countryName(lookup[a.id])} · ${a.points}/100`})):null;
  const map = isCapital ? <ProximityMap region={region} disabled={Boolean(result)||game.finished||confirm} onPointClick={answer} guessPoint={!game.finished ? result?.guess : null} reviewPoints={reviewPoints} reveal={result && !game.finished ? {country:target,correct:result.correct,showCapital:true} : null} />
    : <SubdivisionMap kind={kind} features={data} districts={districtLines} playableIds={playableIds} answered={Boolean(result)||game.finished||confirm||locked||leaving} onChoose={answer} solved={correct} wrong={game.finished?wrong:[]} flash={game.finished ? null : flash} keepCorrect={game.finished || game.keepCorrect} review={game.finished} focusIds={game.queue} targetId={typed && !locked && !game.finished ? String(target.id) : null} />;
  const newQueue = () => extraQueueIds(kind, data, districtSelection);
  function startRoundSet(ids, practice = false) {
    setTraining(true);
    setNormalStart(performance.now());
    setInput('');
    setGame(initial(ids, game.keepCorrect, practice));
  }
  if (game.finished) {
    const areas = [...districtNames, ...islandRegions];
    const areaLabel = islandRegions.some(region => districtSelection?.includes(region.id)) ? 'zonas' : 'distritos';
    const area = trainingDistricts && (districtSelection.length === 1
      ? areas.find(area => area.id === districtSelection[0])?.label
      : `${districtSelection.length} ${areaLabel}`);
    const context = area ? `${area} · ${game.queue.length} concelhos` : `${game.queue.length} rondas`;
    return <ResultsScreen summary={ranked ? <RaceSummary streak={longestCorrectStreak(game.answers)} race={race} typed={typed} hits={correct.length}/> : null} answers={game.answers} title={typed ? typedTitles[kind] : titles[kind]} context={ranked ? (demo?'DEMO · ':'')+(en?'Competitive':'Competitivo')+' · '+(typed?(en?'Type':'Escrever'):(en?'Find':'Encontrar')) : context} score={game.score} correct={correct.length} total={game.queue.length}
      mistakes={wrong.length} newRecord={game.newRecord} onRetry={() => startRoundSet(wrong, true)}
      onReplay={ranked ? onRaceRestart : () => startRoundSet(newQueue())} onExit={onExit} map={map}
      mapNote={isCapital ? 'Vermelho: fora do país ou a mais de 100 km' : 'Vermelho: erros · Verde: acertos'} />;
  }
  return <main ref={screenRef} data-typed={typed || undefined} data-feedback={Boolean(result) || undefined} className={`game-screen play-screen world-map-play accent-lime ${isMunicipal ? 'municipality-play' : ''}`}>
    {locked && <div className="race-count" role="status">
      <Icon name="trophy" size={26}/>
      {race.phase==='error'?<><p>{en?'Could not start the competition. Check your connection.':'Não foi possível iniciar a competição. Verifica a ligação.'}</p>
        <button className="secondary-button" onClick={onRaceRestart}>{en?'Retry':'Tentar de novo'}</button></>:
        <><span>{demo?'DEMO · ':''}{en?'COMPETITIVE':'COMPETITIVO'}</span><strong key={race.count}>{race.count||'…'}</strong></>}
      <button className="secondary-button" onClick={onExit}>{en?'Back':'Voltar'}</button>
    </div>}
    {notice && race.phase==='interrupted' && <div role="status" className="race-interrupted">{en?'Interrupted · Now playing unranked':'Partida interrompida · Agora sem classificação'}</div>}
    {result && (isCapital || result.correct) && <PointsBurst points={earnedPoints} placement="upper" />}
    <div className="game-map-area">{map}</div>
    {!locked && <>
    <div className={'play-score-panel'+(ranked?' race-panel':'')}>
      <button className="play-exit" aria-label="Guardar e sair" onClick={race.playing?()=>setLeaving(true):onExit}><Icon name="back" size={18}/><KiwiMark size={23}/></button>
      <PlayScore score={game.score} streak={streak} />
      <div className="play-round"><span>RONDA</span><strong>{game.index + 1}<small>/{game.queue.length}</small></strong></div>
      {ranked ? <RaceClock start={race.start} frozen={race.frozen}/> : isMunicipal && showTime && <RaceClock start={normalStart}/>}
    </div>
    <section key={`${game.queue[game.index]}:${game.index}`} className={`play-question${typed ? ' has-input' : ''}`}>
      <span className="play-instruction">{isCapital ? 'COLOCA O PIN O MAIS PERTO POSSÍVEL' : typedPrompt ? typedPrompt.instruction : isMunicipal ? 'ENCONTRA O CONCELHO' : 'ENCONTRA O ESTADO'}</span>
      {typed ? <>
        <h1 className="sr-only">{typedPrompt.question}</h1>
        <div className="play-input-row">
          <form onSubmit={event => { event.preventDefault(); answer(input); }}>
            <SuggestionInput inputRef={inputRef} label={typedPrompt.label} placeholder={`${typedPrompt.label}…`}
              value={input} onChange={setInput} onSelect={answer} disabled={Boolean(result) || confirm}
              enabled={hints} items={hints ? getSubdivisionSuggestions(suggestionPool, input, isMunicipal ? 'pt' : 'en') : []} />
            <button type="submit" aria-label="Confirmar resposta" disabled={Boolean(result) || !input.trim()}>
              <Icon name="enter" size={19} />
            </button>
          </form>
          <button className="play-skip" type="button" onClick={() => answer(null)} disabled={Boolean(result)}
            aria-label="Saltar pergunta e revelar a resposta">SALTAR</button>
        </div>
      </> : <h1 translate={isMunicipal ? 'no' : undefined} lang={isMunicipal ? 'pt-PT' : undefined}>
        {isCapital ? `${target.capital} · ${target.nome_pt}` : targetName}
      </h1>}
    </section>
    <PlayControls open={settings} onOpen={setSettings} onRestart={() => setConfirm(true)}>
      {isMunicipal && !ranked && <MapSwitch compact checked={showTime} onChange={setShowTime}
        icon="timer" label={en ? 'Timer' : 'Cronómetro'} />}
      {!ranked && !isCapital && <KeepCorrectControl compact checked={game.keepCorrect}
        onChange={value => setGame(g => ({ ...g, keepCorrect: value, usedMapHints: g.usedMapHints || value }))} />}
      {!ranked && typed && <SuggestionsControl checked={suggestionsEnabled} onChange={onSuggestionsChange} />}
      {isCapital && <div className="play-scope">ATÉ 100 PONTOS · FORA DO PAÍS: MÁXIMO 25</div>}
    </PlayControls>
    {result && <div className={`play-feedback ${result.correct ? 'is-correct' : 'is-wrong'}`} role="status">
      <div>
        <EarnedPoints points={earnedPoints}>
          {isCapital ? ` · ${Math.round(result.distance)} km` : ''}
        </EarnedPoints>
        {isCapital
          ? <p>{`${target.capital} · ${target.nome_pt} · ${result.inCountry ? 'No país certo' : 'Fora do país · máximo 25 pontos'}`}</p>
          : <p><span translate={isMunicipal || typed ? 'no' : undefined} lang={isMunicipal ? 'pt-PT' : typed ? 'en-US' : undefined}>{targetName}</span>
            {isMunicipal && !typed && !result.correct ? ' · resposta a amarelo' : ''}</p>}
      </div>
    </div>}
    {leaving && <Modal title={en?'Leave competition?':'Sair da competição?'} onClose={()=>setLeaving(false)}>
      <p>{en?'You can resume later, but the result won’t count for the leaderboard.':'Podes retomar mais tarde, mas o resultado deixa de contar para a classificação.'}</p>
      <div className="modal-actions"><button className="primary-button" onClick={()=>setLeaving(false)}>CONTINUAR</button>
      <button className="secondary-button danger-button" onClick={()=>{race.interrupt();onExit();}}>{en?'Save and exit':'Guardar e sair'}</button></div>
    </Modal>}
    {confirm && <Modal title="Reiniciar esta partida?" onClose={() => setConfirm(false)}>
      <p>O progresso desta partida será substituído.</p>
      <div className="modal-actions">
        <button className="primary-button" onClick={() => setConfirm(false)}>CONTINUAR</button>
        <button className="secondary-button danger-button" onClick={() => {
          if(ranked){race.interrupt();removeExtra(kind,saveRegion);onRaceRestart();return;}
          startRoundSet(game.practice ? game.queue : newQueue(), game.practice);
          setConfirm(false);
        }}>REINICIAR</button>
      </div>
    </Modal>}
    </>}
  </main>;
}
