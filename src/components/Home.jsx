import { useRankedBests } from './MunicipalBadges.jsx';
import {MunicipalOptions} from './MunicipalCompetition.jsx';
import { resumable } from '../lib/resumable.js';
import { extraScope, readExtra, readExtraRecord, readCapitalRecord } from '../lib/extra-game.js';
import { GAME_CATEGORIES, categoryHasGame } from '../lib/categories.js';
import { toggleRegion, regionIncludes } from '../lib/regions.js';
import { useState } from 'react';
import { MODES, REGIONS, getPool } from '../data/index.js';
import { saveKey } from '../lib/activity.js';
import { scoreKey } from '../lib/game.js';
import { Icon, KiwiMark } from './Icon.jsx';
import GameCardHeading from './GameCardHeading.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';
import KiwiFacts from './KiwiFacts.jsx';
import GameCardActions from './GameCardActions.jsx';
import DistrictPicker from './DistrictPicker.jsx';
import StadiumCard, {hasStadiumSave} from './StadiumCard.jsx';
import { ChallengeCard, hasChallengeSave } from './ChallengeCards.jsx';

export default function Home({
  difficulty, scores, onStart, onCompete, saves: snapshots = {}, onResume, onDaily, moving,
  includeTerritories = false, setIncludeTerritories = () => {}, onLogin, onExtraStart = () => {}, initialCategory = null, initialCompetition = null, initialCapitalRegion = 'mundo',
  onChallengeStart = () => {}, districtSelection = null, onDistrictSelectionChange,
  typedDistrictSelection = null, onTypedDistrictSelectionChange,
}) {
  const {locale}=useLocale();
  const {data:bests}=useRankedBests();
  const en=locale==='en';
  const saves = Object.fromEntries(Object.entries(snapshots).filter(([, run]) => resumable(run)));
  const [regions, setRegions] = useState(() => Object.fromEntries(MODES.map(mode => [mode.id, Object.values(saves).filter(save => save.mode === mode.id).sort((a, b) => b.updatedAt - a.updatedAt)[0]?.region || 'mundo'])));
  const [capitalRegion, setCapitalRegion] = useState(initialCapitalRegion);
  const [competition, setCompetition] = useState(initialCompetition);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [lastCategory, setLastCategory] = useState(initialCategory);
  const shownCategory = selectedCategory || lastCategory;
  const activeCategory = GAME_CATEGORIES.find(category => category.id === shownCategory);
  const hasRegionalSave = [false, true].some(typed => {
    const districts = typed ? typedDistrictSelection : districtSelection;
    return resumable(readExtra('estados', extraScope('estados', 'mundo', false, null, typed))) ||
      resumable(readExtra('municipios', extraScope('municipios', 'mundo', false, districts, typed)));
  });
  const hasPinSave = resumable(readExtra('capitais', extraScope('capitais', capitalRegion, includeTerritories)));
  const countryTotal = getPool('mundo', false).length;
  const worldTotal = getPool('mundo', includeTerritories).length;
  return <main className="home-shell island-home" inert={moving || undefined}>
    <section className="hero restored-hero island-hero" aria-labelledby="hero-title">
      <div className="hero-copy">
        <h1 id="hero-title" className="home-wordmark" aria-label="GeoKiwi" translate="no">
          <span className="home-wordmark-geo">GE</span>
          <KiwiMark />
          <span className="home-wordmark-kiwi">KIWI</span>
        </h1>
        <button id="daily-entry" className="night-daily-entry" type="button" onClick={onDaily}>
          <Icon name="chevron" size={11} />
          {en ? 'Daily' : 'Diário'}
          <Icon name="chevron" size={11} />
        </button>
      </div>
    </section>
    <section className="games-section" id="jogos" aria-labelledby="games-title">
      <div className="section-heading">
        <h2 id="games-title">Escolhe o teu jogo</h2>
      </div>

      <div className="category-grid" aria-label="Categorias de jogos">
        {GAME_CATEGORIES.map((category, index) => {
          const open = selectedCategory === category.id;
          const hasSave = Object.values(saves).some(save => categoryHasGame(category, save.mode)) ||
            (category.id === 'capitais' && hasPinSave) ||
            (category.id === 'regionais' && hasRegionalSave) ||
            (category.id === 'desafios' && (hasChallengeSave('clues') || hasChallengeSave('explorer') || hasStadiumSave()));
          return <button type="button" key={category.id} className={`category-card accent-${category.color} ${open ? 'is-open' : ''}`}
            style={{ '--card-entry-delay': `${index * 80}ms` }}
            aria-expanded={open} aria-controls="category-games" onClick={() => { setCompetition(null); setLastCategory(category.id); setSelectedCategory(open ? null : category.id); }}>
            <span className="category-icon"><Icon name={category.icon} size={48}/></span>
            <span className="category-copy"><strong>{category.name}</strong><small>{category.description}</small><span>{category.games.length} {category.games.length===1?'JOGO':'JOGOS'}{hasSave ? ' · PARTIDA GUARDADA' : ''}</span></span>
            <span className="category-toggle" aria-hidden="true"><Icon name={open ? 'minus' : 'plus'} size={17}/></span>
          </button>;
        })}
      </div>
      <div id="category-games" className={`category-expansion ${selectedCategory ? 'is-open' : ''}`} aria-hidden={!selectedCategory} inert={!selectedCategory}>
        <div className="category-expansion-inner">{activeCategory && <section className={`category-content accent-${activeCategory.color}`} key={activeCategory.id} aria-label={`Jogos de ${activeCategory.name}`}>
          <div className="category-heading"><span>{activeCategory.name}</span></div>
          {['paises', 'capitais'].includes(activeCategory.id) && <div className="home-map-settings">
            <button type="button" className={`territories-control ${includeTerritories ? 'is-on' : ''}`}
              role="switch" aria-checked={includeTerritories} onClick={() => setIncludeTerritories(!includeTerritories)}>
              <span>
                <strong>Incluir territórios</strong>
                <small>{countryTotal} países{includeTerritories ? ` + ${worldTotal - countryTotal} territórios` : ''}</small>
              </span>
              <span className="territories-total" aria-live="polite" aria-atomic="true">
                <b key={worldTotal}>{worldTotal}</b>
                <small>TOTAL · {includeTerritories ? 'LIGADO' : 'DESLIGADO'}</small>
              </span>
            </button>
          </div>}
          <div className="games-grid category-games-grid" data-category={activeCategory.id}>
        {MODES.filter(mode => categoryHasGame(activeCategory, mode.id)).map(mode => {
          const region = regions[mode.id];
          const saved = saves[saveKey(mode.id, region, includeTerritories)];
          const legacy = saves[saveKey(mode.id, region)];
          const high = scores[scoreKey(mode.id, region, difficulty, includeTerritories)] || 0;
          return <article className={`game-card simple-game-card accent-${activeCategory.color}`} key={mode.id} aria-labelledby={`mode-title-${mode.id}`}>
            <GameCardHeading bests={bests} mode={mode.id} title={mode.title} titleId={`mode-title-${mode.id}`}/>
            <MunicipalOptions mode={mode.id} initiallyRanked={competition === mode.id} onLogin={onLogin} onStart={()=>onCompete(mode.id)}>
            <div className="region-heading">REGIÕES <span aria-live="polite">{getPool(region, includeTerritories).length} {includeTerritories ? 'países e territórios' : 'países'}</span></div>
            <div className="region-grid" aria-label={`Região do jogo ${mode.id}`}>
              {REGIONS.filter(r => r.id !== 'mundo').map(r => <button key={r.id} aria-pressed={region !== 'mundo' && regionIncludes(region, r.id)} className={`${region !== 'mundo' && regionIncludes(region, r.id) ? 'selected' : ''} ${saves[saveKey(mode.id, r.id, includeTerritories)] ? 'has-save' : ''}`} title={saves[saveKey(mode.id, r.id, includeTerritories)] ? 'Partida guardada nesta região' : undefined} onClick={() => setRegions(previous => ({ ...previous, [mode.id]: toggleRegion(region, r.id) }))}>{r.name}</button>)}
              <button className={`world-region ${region === 'mundo' ? 'selected' : ''}`} aria-pressed={region === 'mundo'} onClick={() => setRegions(previous => ({ ...previous, [mode.id]: 'mundo' }))}><Icon name="globe" size={13} />Mundo Todo<span>{getPool('mundo', includeTerritories).length}</span></button>
            </div>
            <div className="card-score"><span><Icon name="trophy" size={14} /> RECORDE</span><strong>{String(high).padStart(4, '0')}</strong></div>
            <GameCardActions saved={saved} legacy={legacy} scopeLabel={saved ? includeTerritories ? 'COM TERRITÓRIOS' : 'SÓ PAÍSES' : legacy ? 'COM TERRITÓRIOS' : undefined} onResume={() => onResume(saved)} onResumeLegacy={() => onResume(legacy)} onStart={() => onStart(mode.id, region)} />
            </MunicipalOptions>
          </article>;
        })}
        {[
        {id:5,kind:'municipios',title:'Concelhos de Portugal'},
        {id:11,kind:'municipios',title:'Escreve o concelho',typed:true},
        {id:6,kind:'capitais',title:'Aproximação de capitais',detail:'Coloca o pin perto da capital.',icon:'city'},
        {id:7,kind:'estados',title:'Estados dos EUA'},
        {id:12,kind:'estados',title:'Escreve o estado',typed:true}
      ].filter(item => categoryHasGame(activeCategory, item.id)).map(item => {
        const region = item.kind === 'capitais' ? capitalRegion : 'mundo';
        const typed = item.typed ?? false;
        const municipalityDistricts = typed ? typedDistrictSelection : districtSelection;
        const setMunicipalityDistricts = typed ? onTypedDistrictSelectionChange : onDistrictSelectionChange;
        const districts = item.kind === 'municipios' ? municipalityDistricts : null;
        const awaitingDistricts = districts?.length === 0;
        const scope = awaitingDistricts ? null : extraScope(item.kind, region, includeTerritories, districts, typed);
        const saved = scope ? resumable(readExtra(item.kind,scope)) : null;
        const high = !scope ? 0 : item.kind === 'capitais' ? readCapitalRecord(scope) : readExtraRecord(item.kind,`${scope}:${difficulty}`);
        const actions = <>
        <div className="card-score"><span><Icon name="trophy" size={14}/> RECORDE</span><strong>{String(high).padStart(4,'0')}</strong></div>
        <GameCardActions saved={saved} disabled={awaitingDistricts} onResume={() => onExtraStart(item.kind, region, true, districts, typed)}
          onStart={() => onExtraStart(item.kind, region, false, districts, typed)} />
        </>;
        return <article className={`game-card simple-game-card accent-${activeCategory.color}`} key={item.id} aria-labelledby={`mode-title-${item.id}`}>
        <GameCardHeading mode={item.id} title={item.title} titleId={`mode-title-${item.id}`}
          bests={bests}/>
        {item.kind === 'municipios' ? <MunicipalOptions initiallyRanked={competition === item.id} mode={item.id} onLogin={onLogin} onStart={()=>onExtraStart(item.kind,region,false,null,typed,true)}>
        <div className="municipality-picker">
          <span className="region-heading">ÁREA DE JOGO</span>
          <div className="municipality-options" role="group" aria-label="Escolher zona">
            <button type="button" className={districts === null ? 'selected' : ''} aria-pressed={districts === null}
              onClick={() => setMunicipalityDistricts(null)}>Portugal</button>
            <button type="button" className={districts !== null ? 'selected' : ''} aria-pressed={districts !== null}
              onClick={() => setMunicipalityDistricts(current => current ?? [])}>Treinar distritos</button>
          </div>
          {districts !== null && <DistrictPicker selected={districts} onChange={setMunicipalityDistricts} />}
        </div>
        {actions}
        </MunicipalOptions> : item.kind === 'estados' ?
          <MunicipalOptions mode={item.id} initiallyRanked={competition === item.id} onLogin={onLogin} onStart={()=>onExtraStart(item.kind,region,false,null,typed,true)}>
            {actions}
          </MunicipalOptions> : <>
        {item.kind === 'capitais' && <><div className="region-heading">REGIÕES <span aria-live="polite">{getPool(region, includeTerritories).length} {includeTerritories ? 'países e territórios' : 'países'}</span></div><div className="region-grid">{REGIONS.filter(r=>r.id!=='mundo').map(r=><button key={r.id} aria-pressed={region!=='mundo'&&regionIncludes(region,r.id)} className={region!=='mundo'&&regionIncludes(region,r.id)?'selected':''} onClick={()=>setCapitalRegion(toggleRegion(region,r.id))}>{r.name}</button>)}<button className={`world-region ${region==='mundo'?'selected':''}`} aria-pressed={region==='mundo'} onClick={()=>setCapitalRegion('mundo')}><Icon name="globe" size={13}/> Mundo Todo<span>{getPool('mundo',includeTerritories).length}</span></button></div></>}
        {actions}
        </>}
        </article>;
      })}
      {categoryHasGame(activeCategory,9)&&<ChallengeCard key="clues" kind="clues" color={activeCategory.color} onStart={onChallengeStart}/>}
      {categoryHasGame(activeCategory,8)&&<ChallengeCard key="explorer" kind="explorer" color={activeCategory.color} onStart={onChallengeStart}/>}
      {categoryHasGame(activeCategory,10)&&<StadiumCard color={activeCategory.color} onStart={onChallengeStart}/>}
      </div>
        </section>}</div>
      </div>
      <KiwiFacts locale={locale} />
    </section>

  </main>;
}
