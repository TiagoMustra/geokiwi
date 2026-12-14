import { resumable } from './lib/resumable.js';
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MODES, REGIONS, countries, getPool } from './data/index.js';
import { createGame, readScores, saveScore, scoreKey, readKeepCorrect, saveKeepCorrect, readMapView, saveMapView, readSuggestions, saveSuggestions, readIncludeTerritories, saveIncludeTerritories } from './lib/game.js';
import { Icon } from './components/Icon.jsx';
import { readExtra, extraScope } from './lib/extra-game.js';
import { readActivity, checkpoint, writeActivity, restoreGame, saveKey } from './lib/activity.js';
import DailyRanking from './components/DailyRanking.jsx';
import Leaderboards from './components/Leaderboards.jsx';
import { rankedMode } from './lib/ranked-modes.js';
import { BoardNavigation } from './components/MunicipalCompetition.jsx';
import PlayerProfile from './components/PlayerProfile.jsx';
import { useLocale } from './i18n/LocaleContext.jsx';
import Home from './components/Home.jsx';
import AccountControl from './auth/AccountControl.jsx';
import Avatar from './auth/Avatar.jsx';
import { clearGoogleDailyReturn, initialGoogleReturnPage } from './auth/google.js';
import Game from './components/Game.jsx';
import ExtraGame from './components/ExtraGame.jsx';
import Modal from './components/Modal.jsx';
import LanguageControl from './components/LanguageControl.jsx';
import './legal-footer.css';
import { readExplorerSave } from './lib/explorer-game.js';
import { readQuizSave } from './quiz/storage.js';
import { readStadiumSave } from './lib/stadium-game.js';
import { useAccount } from './auth/AccountProvider.jsx';
import NightBackdrop from './night/NightBackdrop.jsx';
import useHomeIntro from './night/useHomeIntro.js';
import { readDailyLanterns, rememberDailyLanterns } from './night/appearance.js';
import { cosmeticFor, readCosmetics, saveCosmetics, selection } from './lib/profile-cosmetics.js';
const DailyChallenge = lazy(() => import('./daily/DailyChallenge.jsx'));
const StadiumGame = lazy(() => import('./components/StadiumGame.jsx'));
const ExplorerGame = lazy(() => import('./components/ExplorerGame.jsx'));
const CountryClueGame = lazy(() => import('./components/CountryClueGame.jsx'));

export default function App() {
  const { locale } = useLocale();
  const account = useAccount();
  const { user, dataEpoch } = account;
  const accountId = user?.id;
  const [page, setPage] = useState(initialGoogleReturnPage);
  const rankingReturn = useRef(null);
  useEffect(clearGoogleDailyReturn, []);
  const [challenge, setChallenge] = useState(null);
  const [pendingChallenge, setPendingChallenge] = useState(null);
  const [activity, setActivity] = useState(() => readActivity(countries));
  const activityRef = useRef({ value: activity, persisted: true });
  const [storageAvailable, setStorageAvailable] = useState(true);
  const [pendingExtra, setPendingExtra] = useState(null);
  const [districtSelection, setDistrictSelection] = useState(null);
  const [typedDistrictSelection, setTypedDistrictSelection] = useState(null);
  const lastCategory = useRef(null);
  const lastCapitalRegion = useRef('mundo');
  const [pendingStart, setPendingStart] = useState(null);
  const [extra, setExtra] = useState(null);
  const [config, setConfig] = useState(null);
  const [gameId, setGameId] = useState(0);
  const [difficulty, setDifficulty] = useState(() => readKeepCorrect() ? 'normal' : 'dificil');
  const [mapView, setMapView] = useState(() => readMapView());
  const [includeTerritories, setIncludeTerritories] = useState(() => readIncludeTerritories());
  const [suggestionsEnabled, setSuggestionsEnabled] = useState(() => readSuggestions());
  const [cameraDestination, setCameraDestination] = useState(null);
  const [dailyScene, setDailyScene] = useState(null);
  const [dailyLanterns, setDailyLanterns] = useState(() => readDailyLanterns(accountId));
  const [cosmetics, setCosmetics] = useState(() => readCosmetics(accountId));
  const frame = cosmeticFor('frame', cosmetics.frame).color;
  const scarf = cosmeticFor('scarf', cosmetics.scarf);
  const [scores, setScores] = useState(() => readScores());
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [modal, setModal] = useState(null);
  const [storageNotice, setStorageNotice] = useState(false);
  const audioRef = useRef(null);
  const playing = Boolean(config || extra || challenge);
  const returningFromProfile = useRef(false);
  const [profileDestination, setProfileDestination] = useState(null);
  useEffect(() => {
    if (!profileDestination) return;
    const timer = setTimeout(() => {
      setPage(profileDestination);
      setProfileDestination(null);
      window.scrollTo({ top: 0, behavior: "instant" });
    }, 230);
    return () => clearTimeout(timer);
  }, [profileDestination]);
  function switchProfile(destination) {
    returningFromProfile.current = destination === "home";
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPage(destination);
      window.scrollTo({ top: 0, behavior: "instant" });
    } else setProfileDestination(destination);
  }
  const pan = cameraDestination !== null;
  const [visitedPlayer, setVisitedPlayer] = useState(null);
  const [boardMode, setBoardMode] = useState(5);
  const [competitionTarget, setCompetitionTarget] = useState(null);
  useEffect(() => {
    if (page === 'home') setCompetitionTarget(null);
  }, [page]);
  const showingBoards = page === 'leaderboards';
  const sceneDestination = profileDestination === 'leaderboards' ? 'profile' : profileDestination;
  const showingRanking = page === 'daily-ranking';
  // Keep the quiz and camera mounted while the leaderboard covers the Daily.
  const view = cameraDestination ?? (showingRanking ? 'daily' : showingBoards ? 'profile' : page);
  const homeMounted = !playing && (page === 'home' || cameraDestination === 'home');
  const dailyMounted = !playing && (page === 'daily' || showingRanking || cameraDestination === 'daily');
  const siteChrome = !dailyMounted || homeMounted;
  const homeIntro = useHomeIntro(page === 'home' && !playing && !pan && !modal);
  const onCameraRest = useCallback(destination => {
    setPage(destination);
    setCameraDestination(null);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);
  const updateDailyScene = useCallback(scene => {
    setDailyScene(scene);
    if (scene?.complete) {
      const result = { date: scene.date, points: scene.points };
      setDailyLanterns(result);
      rememberDailyLanterns(accountId, result);
    }
  }, [accountId]);

  useEffect(() => { saveKeepCorrect(difficulty === 'normal'); }, [difficulty]);
  useEffect(() => { saveMapView(mapView); }, [mapView]);
  useEffect(() => { saveSuggestions(suggestionsEnabled); }, [suggestionsEnabled]);
  useEffect(() => { saveIncludeTerritories(includeTerritories); }, [includeTerritories]);
  useLayoutEffect(() => {
    if (page === 'daily-ranking') {
      window.scrollTo({ top: 0, behavior: 'instant' });
    } else if (page === 'daily' && rankingReturn.current) {
      const { scrollTop, button } = rankingReturn.current;
      rankingReturn.current = null;
      window.scrollTo({ top: scrollTop, behavior: 'instant' });
      button.focus({ preventScroll: true });
    }
  }, [page]);
  useLayoutEffect(() => { setCosmetics(readCosmetics(accountId)); }, [accountId]);
  useLayoutEffect(() => {
    if (activityRef.current.persisted) {
      const saved = readActivity(countries, undefined, activityRef.current.value);
      activityRef.current = { value: saved, persisted: true };
      setActivity(saved);
    }
    setScores(readScores());
  }, [dataEpoch]);

  useEffect(() => {
    const listener = () => setScores(readScores());
    window.addEventListener('storage', listener);
    return () => window.removeEventListener('storage', listener);
  }, []);

  const sound = useCallback(correct => {
    if (!soundEnabled) return;
    try {
      const AudioClass = window.AudioContext || window.webkitAudioContext;
      audioRef.current ||= new AudioClass();
      const audio = audioRef.current;
      audio.resume();
      [0, 0.1].forEach((delay, index) => {
        const oscillator = audio.createOscillator();
        const volume = audio.createGain();
        oscillator.type = 'square';
        oscillator.frequency.value = correct ? (index ? 880 : 587) : (index ? 130 : 196);
        volume.gain.setValueAtTime(0.025, audio.currentTime + delay);
        volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + delay + 0.15);
        oscillator.connect(volume); volume.connect(audio.destination);
        oscillator.start(audio.currentTime + delay); oscillator.stop(audio.currentTime + delay + 0.15);
      });
    } catch { /* Sound is optional on browsers without Web Audio. */ }
  }, [soundEnabled]);

  const saveProgress = useCallback(game => {
    const cached = activityRef.current;
    // Another tab can write before its storage event is handled here.
    const latest = cached.persisted ? readActivity(countries, undefined, cached.value) : cached.value;
    const updated = checkpoint(latest, game);
    const persisted = writeActivity(updated);
    activityRef.current = { value: updated, persisted };
    setActivity(updated);
    setStorageAvailable(persisted);
    if (!persisted) setStorageNotice(true);
  }, []);

  function launch(mode, region, scope = includeTerritories, practicePool = null, competitive = false) {
    const initialGame = createGame({ mode, region, difficulty: competitive ? 'dificil' : difficulty, includeTerritories: scope, pool: practicePool || getPool(region, scope), practice: Boolean(practicePool) });
    if (!competitive) saveProgress(initialGame);
    setConfig({ mode, region, difficulty, initialGame, competitive }); setPage('home'); setGameId(id => id + 1);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function start(mode, region, competitive=false) {
    const scope = competitive ? false : includeTerritories;
    if (resumable(activityRef.current.value.saves[saveKey(mode, region, scope)])) { setPendingStart({ mode, region, scope, competitive }); setModal('new'); }
    else launch(mode, region, scope, null, competitive);
  }
  function resume(snapshot) {
    const initialGame = restoreGame(snapshot, countries);
    if (!initialGame) return;
    setConfig({ mode: initialGame.mode, region: initialGame.region, difficulty: initialGame.difficulty, initialGame });
    setPage('home'); setGameId(id => id + 1); window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function openExtra(next) {
    if (showingBoards) setPage('home');
    setExtra(next); setModal(null); setGameId(id => id + 1);
    window.scrollTo({top: 0, behavior: 'instant'});
  }
  function startExtra(kind, region, resume, districts = null, typed = false, competitive = false) {
    const next = {kind, region, resume, includeTerritories, districts, typed, competitive};
    const scope = extraScope(kind, region, includeTerritories, districts, typed);
    if (!resume && resumable(readExtra(kind, scope))) { setPendingExtra(next); setModal('extra-new'); } else openExtra(next);
  }
  function openChallenge(next) { setConfig(null); setExtra(null); setChallenge(next); setModal(null); setGameId(id => id + 1); window.scrollTo({top:0,behavior:'instant'}); }
  function startChallenge(kind,_rounds,resume=false,difficulty='EASY') {
    const rounds=10;
    const next={kind,rounds,resume,difficulty};
    const saved=kind==='stadiums'?readStadiumSave():kind==='explorer'?readExplorerSave(rounds):readQuizSave(rounds,difficulty);
    if(!resume&&resumable(saved)){setPendingChallenge(next);setModal('challenge-new');}else openChallenge(next);
  }
  function home() {
    if (config) lastCategory.current = config.mode <= 2 ? 'paises' : 'capitais';
    if (extra) {
      lastCategory.current = extra.kind === 'capitais' ? 'capitais' : 'regionais';
      if (extra.kind === 'capitais') lastCapitalRegion.current = extra.region;
    }
    if (challenge) lastCategory.current = 'desafios';
    setChallenge(null); setExtra(null); setConfig(null); setModal(null);
    if (page === 'profile' || showingBoards) switchProfile('home');
    else if (page === 'daily') setCameraDestination('home');
    else { setCameraDestination(null); setPage('home'); }
  }
  function openBoards(mode = boardMode) {
    setVisitedPlayer(null);
    setBoardMode(mode);
    if(config){ lastCategory.current=rankedMode(mode).category; setConfig(null); }
    if (page === 'home' && !playing) { switchProfile('leaderboards'); return; }
    if (extra) {
      lastCategory.current = 'regionais';
      setExtra(null);
    }
    setPage('leaderboards');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function openProfile() {
    setVisitedPlayer(null);
    if (page !== 'profile' && user) void account.refreshProfile();
    if (page === 'home') { switchProfile('profile'); return; }
    setPage('profile');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function openRanking(event) {
    if (page !== 'daily' || pan) return;
    rankingReturn.current = { scrollTop: window.scrollY, button: event.currentTarget };
    setPage('daily-ranking');
  }

  const outfitQueue = useRef(Promise.resolve());
  const outfitOwner = useRef(null);
  const [outfitFailed, setOutfitFailed] = useState(false);
  function publishOutfit(next) {
    if (!accountId || !account.client) return;
    outfitQueue.current = outfitQueue.current.then(async () => {
      if (outfitOwner.current !== accountId) return;
      const {error,data} = await account.client.from('profiles').update({board_outfit:next})
        .eq('id',accountId).select('board_outfit').single();
      if (outfitOwner.current === accountId) setOutfitFailed(Boolean(error || !data));
    }).catch(() => { if (outfitOwner.current === accountId) setOutfitFailed(true); });
  }
  useEffect(() => {
    if (!accountId || !account.profile) { outfitOwner.current = null; return; }
    if (outfitOwner.current === accountId) return;
    outfitOwner.current = accountId;
    setOutfitFailed(false);
    if (account.profile.board_outfit) {
      const current = selection(account.profile.board_outfit);
      setCosmetics(current);
      saveCosmetics(accountId,current);
    } else {
      publishOutfit(readCosmetics(accountId));
    }
  }, [accountId,account.profile]);

  function equipCosmetic(slot, id) {
    const next = { ...cosmetics, [slot]: id };
    setCosmetics(next);
    publishOutfit(next);
    return saveCosmetics(accountId, next);
  }

  function openDaily() {
    returningFromProfile.current = false;
    setChallenge(null); setExtra(null); setConfig(null); setModal(null);
    if (page === 'home' && !playing) {
      setDailyScene(null);
      setCameraDestination('daily');
    } else {
      setCameraDestination(null);
      setPage('daily');
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  const finish = useCallback(game => {
    if (game.practice) return;
    setScores(previous => {
      const result = saveScore(previous, game);
      if (!result.persisted) setStorageNotice(true);
      return result.scores;
    });
  }, []);

  const preferences = <>
    <button type="button" className="sound-toggle" aria-label={soundEnabled ? 'Desativar som' : 'Ativar som'}
      aria-pressed={soundEnabled} onClick={() => setSoundEnabled(enabled => !enabled)}>
      <Icon name={soundEnabled ? 'volume' : 'muted'} size={18} />
    </button>
    <LanguageControl />
  </>;
  const en = locale === 'en';
  const legalLinks = <nav className="legal-links" aria-label={en ? 'Legal information' : 'Informação legal'}>
    <a href={en ? '/privacidade/#english' : '/privacidade/'}>{en ? 'Privacy' : 'Privacidade'}</a>
    <a href={en ? '/termos/#english' : '/termos/'}>{en ? 'Terms' : 'Termos'}</a>
  </nav>;

  return <BoardNavigation.Provider value={openBoards}>
    <div className={`app scenic-app retro-app${playing ? ' is-playing' : homeMounted ? ' is-home' : ''}${pan ? ' is-camera-moving' : ''}${showingRanking ? ' is-daily-ranking' : ''}`} inert={Boolean(profileDestination) || undefined} data-profile-return={homeMounted && returningFromProfile.current || undefined} data-profile-transition={sceneDestination || undefined} data-home-intro={homeIntro || undefined}>
    {siteChrome && <header className="site-header" inert={pan || undefined}><div className="header-inner">
      {!playing && <div className="header-pages" role="navigation">
      <button className="account-trigger profile-trigger" type="button" onClick={page === 'profile' ? home : openProfile}
        aria-expanded={page === 'profile'} aria-label={page === 'profile' ? (en ? 'Back to home' : 'Voltar ao início') : (en ? 'Open profile' : 'Abrir perfil')}>
        <Avatar src={account.profile?.avatar_url} size={26} frame={frame} />
        <span className="profile-trigger-name" translate="no">{account.profile?.display_name || (locale === 'en' ? 'Profile' : 'Perfil')}</span>
        <Icon name="menu" size={14} />
      </button>
      <button type="button" className="boards-trigger" aria-pressed={showingBoards && !visitedPlayer}
        aria-label={en ? 'Leaderboards' : 'Classificações'} onClick={visitedPlayer ? () => setVisitedPlayer(null) : showingBoards ? home : () => openBoards()}>
        <Icon name="trophy" size={18}/><span>{en ? 'Leaderboards' : 'Classificações'}</span>
      </button>
      </div>}
      <div className="header-right">{preferences}</div>
    </div></header>}
    {dailyMounted && <header className="night-daily-controls" inert={pan || undefined}>
      <button type="button" className="night-daily-back" onClick={home}
        aria-label={locale === 'en' ? 'Back to the home page' : 'Voltar à página inicial'}>
        <Icon name="back" size={16} />{locale === 'en' ? 'Home' : 'Início'}
      </button>
      <div className="header-right">
        <button type="button" className="daily-ranking-entry" onClick={openRanking}
          aria-label={en ? 'Leaderboard' : 'Classificação'}>
          <Icon name="trophy" size={16} /><span>{en ? 'Leaderboard' : 'Classificação'}</span>
        </button>
        {preferences}
      </div>
    </header>}
    {challenge ? <Suspense fallback={<main className="mode-loading">A preparar o mapa…</main>}>{challenge.kind === 'stadiums' ? <StadiumGame key={gameId} resume={challenge.resume} onExit={home} /> : challenge.kind === 'explorer' ? <ExplorerGame key={gameId} rounds={challenge.rounds} resume={challenge.resume} onExit={home} /> : <CountryClueGame key={gameId} rounds={challenge.rounds} difficulty={challenge.difficulty} resume={challenge.resume} onExit={home} />}</Suspense> : extra ? <ExtraGame key={gameId} config={extra} onRaceRestart={()=>openExtra(extra)} suggestionsEnabled={suggestionsEnabled} onSuggestionsChange={setSuggestionsEnabled} keepCorrectInitial={difficulty === 'normal'} onExit={home} /> : config ? <Game key={gameId} config={config} suggestionsEnabled={suggestionsEnabled} onSuggestionsChange={setSuggestionsEnabled} soundEnabled={soundEnabled} onSoundChange={setSoundEnabled} initialGame={config.initialGame} onCheckpoint={saveProgress} storageAvailable={storageAvailable} paused={Boolean(modal)} mapView={mapView} onMapViewChange={setMapView} highScores={scores} onKeepCorrectChange={value => setDifficulty(value ? 'normal' : 'dificil')} onExit={home} onReplay={() => launch(config.mode, config.region, config.initialGame.includeTerritories, config.initialGame.practice ? config.initialGame.queue : null, config.competitive)} onRetry={pool => launch(config.mode, config.region, config.initialGame.includeTerritories, pool)} onFinish={finish} sound={sound} /> : showingBoards ?
      <Leaderboards visitedPlayer={visitedPlayer} onVisit={setVisitedPlayer} mode={boardMode} onMode={setBoardMode} onBack={home} onCompete={() => {
        lastCategory.current = rankedMode(boardMode).category;
        setCompetitionTarget(boardMode);
        home();
      }} /> : page === 'profile' ?
      <PlayerProfile activity={activity} onBack={home} onEdit={() => setModal('account')} equipped={cosmetics}
        frame={frame} onEquip={equipCosmetic} outfitFailed={outfitFailed}>
        <footer className="profile-legal">
          {legalLinks}
          <button type="button" onClick={() => setModal('about')}>{en ? 'Data & credits' : 'Dados e créditos'}</button>
        </footer>
      </PlayerProfile> : <>
      {homeMounted && <Home
        onCompete={mode=>start(mode,'mundo',true)} onDaily={openDaily} moving={pan} onChallengeStart={startChallenge} onExtraStart={startExtra} onLogin={()=>setModal("account")}
        districtSelection={districtSelection} onDistrictSelectionChange={setDistrictSelection}
        typedDistrictSelection={typedDistrictSelection} onTypedDistrictSelectionChange={setTypedDistrictSelection}
        initialCompetition={competitionTarget} initialCategory={lastCategory.current} initialCapitalRegion={lastCapitalRegion.current}
        includeTerritories={includeTerritories} setIncludeTerritories={setIncludeTerritories} saves={activity.saves}
        onResume={resume} difficulty={difficulty}
        scores={scores} onStart={start} />}
      {dailyMounted && <Suspense fallback={<main className="daily-quiz night-daily-loading" inert={pan || undefined}>
        <p role="status">{locale === 'en' ? 'Loading…' : 'A carregar…'}</p>
      </main>}>
        <DailyChallenge onSceneChange={updateDailyScene} onFeedback={sound} onRanking={openRanking} retro moving={pan} />
      </Suspense>}
      {showingRanking && <DailyRanking onBack={() => setPage('daily')} />}
    </>}
    {homeMounted && <footer className="home-legal" inert={pan || undefined}>{legalLinks}</footer>}
    {(homeMounted || dailyMounted || showingBoards || page === 'profile') &&
      <NightBackdrop view={sceneDestination ?? view} paused={showingRanking} homeMounted={homeMounted} opening={Boolean(homeIntro)}
        day={dailyScene} result={dailyLanterns} locale={locale} onRest={onCameraRest} scarf={scarf} hat={cosmetics.hat} />}
    {(modal === 'account' || account.recovery) && <AccountControl frame={frame} onClose={() => setModal(null)} />}
    {!dailyMounted && storageNotice && <div className="storage-notice" role="status">Seu navegador bloqueou o armazenamento. O progresso e as estatísticas ficam disponíveis apenas nesta sessão.<button aria-label="Dispensar aviso" onClick={() => setStorageNotice(false)}><Icon name="close" size={14} /></button></div>}
    {modal === 'help' && <Modal title="Pequenas regras. Um mundo de possibilidades." onClose={() => setModal(null)}><div className="help-list">{MODES.map(mode => <div key={mode.id} className={`accent-${mode.color}`}><div className="mode-icon"><Icon name={mode.icon} /></div><div><h3>0{mode.id} / {mode.title}</h3><p>{mode.description} {mode.id === 4 ? 'Um pin sem nome marca a localização da capital.' : ''} {mode.input ? 'O mapa aproxima o país automaticamente. Confirme com Enter ou use Saltar para revelar a resposta sem pontuar.' : 'Arraste para explorar e use + / − ou a rolagem para aproximar.'}</p></div></div>)}</div><div className="rules-box"><p><strong>Localiza o estádio:</strong> 10 rondas. Vês só o nome do estádio; clica no mapa para responder imediatamente. Ganhas até 100 pontos por proximidade, com a mesma regra das capitais. Clube, cidade e país só aparecem na solução.</p><p><strong>Concelhos e estados:</strong> encontra a área pedida no mapa. Se errares, a resposta certa fica destacada a amarelo durante dois segundos antes de avançar. No mapa de Portugal, as linhas mais fortes marcam os limites de distrito no continente.</p><p><strong>Aproximação de capitais:</strong> ganha até 100 pontos por proximidade. Um palpite fora do país recebe no máximo 25 pontos; uma margem de 5 km no mar ajuda com imprecisões costeiras. Os recordes da antiga escala de 5 000 ficam separados.</p><p><strong>Todos os países da região · 100 pontos por acerto.</strong> Cada país aparece uma vez, em ordem aleatória. Mundo Todo percorre todos os destinos da opção escolhida. Uma tentativa por pergunta; o jogo avança automaticamente. Usa Pausar no feedback se quiseres mais tempo para ler.</p><p><strong>Mapa físico:</strong> nos modos de aproximação, explora o relevo, rios e lagos sem nomes nem destaque de países ao passar o rato. Arrasta e amplia para colocar o pin.</p><p><strong>Desafios:</strong> Partidas de 10 rondas. Em Explora o mundo, coloca o pin perto do lugar; rios e áreas contam em todo o seu traçado ou superfície. Em Conhecimento geral, responde a perguntas de nomes, listas, verdadeiro/falso, números, datas, distâncias e pins. A dificuldade define quantos elementos das listas tens de encontrar: um, metade ou todos. Ambos guardam o progresso. Em Conhecimento geral, os números dão pontos por proximidade. A resposta fica visível até clicares no cartão para continuar. As perguntas sobre letras e nomes não têm sugestões.</p><p><strong>Sugestões de nomes:</strong> nos jogos de escrita, começa a escrever e escolhe um nome para responder imediatamente. As setas e Enter também permitem selecionar. Podes ligar ou desligar a ajuda junto ao switch dos acertos a verde. A escolha fica guardada.</p><p><strong>Incluir territórios:</strong> ativa no menu para acrescentar territórios dependentes; por defeito estão excluídos. Kosovo, Palestina e Taiwan estão incluídos na lista principal. A Somalilândia é selecionada como parte da Somália e o seu estatuto é disputado.</p><p><strong>Guardar e retomar:</strong> o progresso e as estatísticas são guardados automaticamente neste navegador, por jogo e região. Usa Guardar e sair para fazer uma pausa; no cartão do jogo podes retomar ou começar de novo.</p><p><strong>Mapa plano / Globo 3D:</strong> escolhe durante o jogo, sem perder o progresso. No globo, arraste para rodar a esfera e use scroll, pinch ou + / − para ampliar. As setas do teclado também rodam o globo; Home recentra. A sua escolha fica guardada.</p><p><strong>Manter acertos a verde:</strong> ligue para deixar os países acertados no mapa, ou desligue para a cor desaparecer após o feedback. Podes mudar esta opção durante a partida.</p><p>Respostas em português ou inglês são aceitas, com ou sem acentos. No jogo 3, capitais partilhadas mostram a região como pista. Os recordes distinguem partidas com e sem ajuda visual. Ao ligar o verde em qualquer momento, a partida conta como assistida.</p></div><button className="primary-button full-width" onClick={() => setModal(null)}>ENTENDI, VAMOS EXPLORAR <Icon name="arrow" size={16} /></button></Modal>}
    {modal === 'about' && <Modal title="Um mapa feito para descobrir." onClose={() => setModal(null)}><p>GeoKiwi usa React, D3.js, TopoJSON e MapLibre GL. As fronteiras do mapa são cartográficas e podem representar territórios e áreas com status disputado. Países muito pequenos contam com marcadores para facilitar a seleção.</p><ul className="credits-list"><li><a href="/downloads/stadium-pinpoint.md" target="_blank" rel="noreferrer">Localiza o estádio · Fontes dos dados ↗</a><span>Estádios e coordenadas · época 2026/27</span></li><li><a href="/licenses/quiz-data.txt" target="_blank" rel="noreferrer">Conhecimento geral · Fontes dos dados ↗</a><span>Fontes das perguntas, estatísticas e fronteiras</span></li><li><a href="/licenses/landmark-photos.txt" target="_blank" rel="noreferrer">Fotografias dos monumentos ↗</a><span>Autores, fontes e licenças das fotografias</span></li><li><a href="https://openfreemap.org/" target="_blank" rel="noreferrer">OpenFreeMap / OpenMapTiles / OpenStreetMap ↗</a><span>Mapa físico dos modos de aproximação · dados ODbL</span></li><li><a href="/licenses/terrain-data.txt" target="_blank" rel="noreferrer">Terrain Tiles / Mapzen ↗</a><span>Relevo e atribuição das fontes de elevação</span></li><li><a href="/licenses/exploration-data.txt" target="_blank" rel="noreferrer">Natural Earth / Wikidata ↗</a><span>Lugares naturais e coordenadas dos desafios · domínio público / CC0</span></li><li><a href="https://www.dgterritorio.gov.pt/atividades/cartografia/cartografia-tematica/caop" target="_blank" rel="noreferrer">DGT / CAOP ↗</a><span>Limites dos concelhos · CC BY 4.0 · versão geográfica disponibilizada por nmota/caop_GeoJSON</span></li><li><a href="https://github.com/topojson/us-atlas" target="_blank" rel="noreferrer">US Atlas / US Census ↗</a><span>Limites dos estados dos EUA · domínio público</span></li><li><a href="https://github.com/topojson/world-atlas" target="_blank" rel="noreferrer">World Atlas / Natural Earth ↗</a><span>Fronteiras 1:10m (plano) / 1:50m (globo) · domínio público</span></li><li><a href="https://www.geonames.org/" target="_blank" rel="noreferrer">GeoNames ↗</a><span>Localização das capitais · CC BY 4.0</span></li><li><a href="https://github.com/mledoze/countries" target="_blank" rel="noreferrer">Mledoze / Countries ↗</a><span>Nomes, capitais e continentes · ODbL</span></li><li><a href="https://github.com/lipis/flag-icons" target="_blank" rel="noreferrer">Flag Icons ↗</a><span>Bandeiras SVG · MIT</span></li><li><a href="https://fonts.google.com/specimen/Press+Start+2P" target="_blank" rel="noreferrer">Press Start 2P + Space Grotesk ↗</a><span>Fontes incluídas localmente · SIL Open Font License</span></li></ul></Modal>}
    {modal === 'new' && pendingStart && <Modal title="Começar uma nova exploração?" onClose={() => setModal(null)}><p>Já tens uma partida guardada neste jogo e região. Começar de novo substitui essa partida; as estatísticas e os recordes são mantidos.</p><div className="modal-actions"><button className="primary-button" onClick={() => { resume(activity.saves[saveKey(pendingStart.mode, pendingStart.region, pendingStart.scope)]); setModal(null); }}>RETOMAR PARTIDA</button><button className="secondary-button danger-button" onClick={() => { launch(pendingStart.mode, pendingStart.region, pendingStart.scope, null, pendingStart.competitive); setModal(null); }}>COMEÇAR NOVO JOGO</button></div></Modal>}
    {modal === 'challenge-new' && pendingChallenge && <Modal title="Começar uma nova exploração?" onClose={() => setModal(null)}><p>Já existe uma partida guardada. Começar de novo substitui esse progresso.</p><div className="modal-actions"><button className="primary-button" onClick={() => openChallenge({...pendingChallenge,resume:true})}>RETOMAR PARTIDA</button><button className="secondary-button danger-button" onClick={() => openChallenge(pendingChallenge)}>COMEÇAR NOVO JOGO</button></div></Modal>}
    {modal === 'extra-new' && pendingExtra && <Modal title="Começar uma nova exploração?" onClose={() => setModal(null)}><p>Já existe uma partida guardada. Começar de novo substitui esse progresso.</p><div className="modal-actions"><button className="primary-button" onClick={() => openExtra({...pendingExtra, resume:true})}>RETOMAR PARTIDA</button><button className="secondary-button danger-button" onClick={() => openExtra(pendingExtra)}>COMEÇAR NOVO JOGO</button></div></Modal>}
  </div></BoardNavigation.Provider>;
}
