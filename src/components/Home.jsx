import { resumable } from '../lib/resumable.js';
import { extraScope, readExtra, readExtraRecord, readCapitalRecord } from '../lib/extra-game.js';
import { GAME_CATEGORIES, categoryHasGame } from '../lib/categories.js';
import { useState } from 'react';
import { MODES, getPool } from '../data/index.js';
import { saveKey } from '../lib/activity.js';
import { scoreKey } from '../lib/game.js';
import { Icon, KiwiMark } from './Icon.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';
import CategoryIcon from './CategoryIcon.jsx';
import CardScope from './CardScope.jsx';
import GameCard from './ArcadeCard.jsx';
import StadiumCard, {hasStadiumSave} from './StadiumCard.jsx';
import { ChallengeCard, hasChallengeSave } from './ChallengeCards.jsx';

export default function Home({
  difficulty, scores, onStart, onCompete, saves: snapshots = {}, onResume, onDaily, moving,
  includeTerritories = false, setIncludeTerritories = () => {}, onLogin, onExtraStart = () => {}, initialCategory = null, initialCompetition = null, initialCapitalRegion = 'mundo',
  onChallengeStart = () => {}, districtSelection = null, onDistrictSelectionChange,
  typedDistrictSelection = null, onTypedDistrictSelectionChange,
}) {
  const {locale}=useLocale();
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
            <CategoryIcon id={category.id}/>
            <span className="category-label">
              <strong>{category.name}</strong>
              <span className="category-info">
                <span translate="no">{category.games.length}{en ? ' games' : ' jogos'}</span>
                {hasSave && <span className="category-save" title={en ? 'Saved game' : 'Partida guardada'}>
                  <Icon name="save" size={12}/><span>{en ? 'Saved' : 'Guardado'}</span>
                </span>}
              </span>
            </span>
            <span className="category-arrow" aria-hidden="true"><Icon name="chevron" size={15}/></span>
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
          const high = scores[scoreKey(mode.id, region, mode.borderless ? 'normal' : difficulty, includeTerritories)] || 0;
          return <GameCard key={mode.id} mode={mode.id} title={mode.id===3?(en?'Find the capital':'Encontrar a capital'):mode.title} record={high}
            initiallyRanked={competition===mode.id} onLogin={onLogin} onCompete={()=>onCompete(mode.id)}
            continents={{
              region, territories:includeTerritories,
              hasSave:id=>saves[saveKey(mode.id,id,includeTerritories)]||saves[saveKey(mode.id,id)],
              onChange:next=>setRegions(previous=>({...previous,[mode.id]:next}))
            }}
            saved={saved} legacy={legacy} onResume={()=>onResume(saved)} onResumeLegacy={()=>onResume(legacy)}
            onStart={()=>onStart(mode.id,region)}>
            {mode.borderless&&<span>{en?'Find countries without borders.':'Encontra os países sem fronteiras.'}</span>}
          </GameCard>;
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
        const title=item.kind==='municipios'
          ? (typed?(en?'Type municipalities':'Escrever concelhos'):(en?'Find municipalities':'Encontrar concelhos'))
          : item.kind==='estados'?(typed?(en?'Type US states':'Escrever estados'):(en?'Find US states':'Encontrar estados')):item.title;
        return <GameCard key={item.id} mode={item.id} title={title} record={high}
          initiallyRanked={competition===item.id} onLogin={onLogin}
          onCompete={()=>onExtraStart(item.kind,region,false,null,typed,true)}
          scope={item.kind==='municipios'?<CardScope selection={districts} onChange={setMunicipalityDistricts}/>:
            item.kind==='estados'&&<span>{en?'United States':'Estados Unidos'} · 50</span>}
          continents={item.kind==='capitais'&&{
            region, territories:includeTerritories, onChange:setCapitalRegion,
            hasSave:id=>resumable(readExtra('capitais',extraScope('capitais',id,includeTerritories)))
          }}
          saved={saved} disabled={awaitingDistricts} onResume={()=>onExtraStart(item.kind,region,true,districts,typed)}
          onStart={()=>onExtraStart(item.kind,region,false,districts,typed)}>
          {item.detail&&<span>{en?'Place the pin near the capital.':item.detail}</span>}
        </GameCard>;
      })}
      {categoryHasGame(activeCategory,9)&&<ChallengeCard key="clues" kind="clues" onStart={onChallengeStart}/>}
      {categoryHasGame(activeCategory,8)&&<ChallengeCard key="explorer" kind="explorer" onStart={onChallengeStart}/>}
      {categoryHasGame(activeCategory,10)&&<StadiumCard onStart={onChallengeStart}/>}
      </div>
        </section>}</div>
      </div>
    </section>

  </main>;
}
