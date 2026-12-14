import { useState } from 'react';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { useAccount } from '../auth/AccountProvider.jsx';
import { boardAvailable, extraRankings, demo, raceTime } from '../lib/municipal-race.js';
import { rankedMode, rankedModes } from '../lib/ranked-modes.js';
import { badgeGoal, shownTier, unlockedTier, preferenceKey } from '../lib/municipal-badges.js';
import { useBoard } from './useBoard.js';

import MunicipalEmblem, { awards } from './MunicipalEmblem.jsx';

export function useRankedBests() {
  const { user } = useAccount();
  return useBoard(0,extraRankings && Boolean(user || demo));
}

export function CardBadge({ id, bests, children }) {
  const { user } = useAccount();
  const mode = rankedMode(id);
  if (!mode || (!demo && !user)) return children;
  if (mode.municipal) return <MunicipalCard key={user?.id} mode={mode} fallback={children}/>;
  const tier = unlockedTier(bests && bests.find(row=>row.mode===id),mode);
  return tier ? <MunicipalEmblem mode={mode} tier={tier} size={68}/> : children;
}

function MunicipalCard({ mode, fallback }) {
  const { data } = useBoard(mode.id);
  const tier = unlockedTier(data && data.find(row => row.is_you),mode);
  return tier ? <MunicipalEmblem mode={mode} tier={tier} size={68}/> : fallback;
}

function BadgeSet({ mode, en, user, client, board }) {
  const { data } = board;
  const { typed, municipal } = mode;
  const [choice, setChoice] = useState(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const me = data && data.find(row => row.is_you && (municipal || row.mode===mode.id));
  const level = unlockedTier(me,mode);
  const selected = choice ?? shownTier(me,mode);
  const remote = municipal && me && me.badge != null && !demo;

  async function equip(tier) {
    if (saving || tier > level) return;
    setSaving(true);
    setFailed(false);
    try {
      if (remote) {
        const { error } = await client.rpc('equip_municipal_badge', {p_typed:typed, p_tier:tier});
        if (error) throw error;
      } else {
        localStorage.setItem(preferenceKey(demo ? 'demo' : user.id, typed), String(tier));
      }
      setChoice(tier);
    } catch { setFailed(true); }
    finally { setSaving(false); }
  }

  return <section className="badge-set">
    <h4>{typed ? (en ? 'Type' : 'Escrever') : (en ? 'Find' : 'Encontrar')}
      {me && <span>{me.hits}/{mode.size} · {raceTime(me.elapsed_ms)}</span>}
    </h4>
    <div className="badge-grid">
        {awards.map((award, i) => <button key={award.en} disabled={!municipal || saving || level <= i} data-earned={level > i}
          aria-pressed={municipal ? selected === i+1 : undefined} onClick={() => equip(i+1)}>
          <MunicipalEmblem mode={mode} tier={i+1} size={88}/>
          <strong>{en ? award.en : award.pt}</strong>
          <span>{badgeGoal(mode,i+1) ?? badgeGoal(mode,1)}</span>
          <small>{!boardAvailable(mode) || !badgeGoal(mode,i+1) ? (en?'Coming soon':'Em breve') :
            level <= i ? (en ? 'Locked' : 'Bloqueado') : !municipal ? (en?'Earned':'Conquistado') : selected === i+1 ?
            (en ? 'Equipped' : 'Equipado') : (en ? 'Equip' : 'Equipar')}</small>
        </button>)}
      </div>
    {municipal && level > 0 && <div className="badge-options">
      <span>{remote ? (en ? 'Visible on the leaderboard' : 'Visível na classificação') :
        (en ? 'Local choice. Others see your highest tier.' : 'Escolha local. Os outros veem o teu melhor nível.')}</span>
      {selected > 0 && <button disabled={saving} onClick={() => equip(0)}>{en ? 'Hide badge' : 'Ocultar crachá'}</button>}
    </div>}
    {failed && <p role="alert">{en ? 'Could not save your choice.' : 'Não foi possível guardar a escolha.'}</p>}
  </section>;
}

export default function MunicipalBadges({ onLogin }) {
  const { locale } = useLocale();
  const en = locale === 'en';
  const { user, client, available } = useAccount();
  const find = useBoard(5,Boolean(user || demo));
  const type = useBoard(11,Boolean(user || demo));
  const others = useRankedBests();
  const [filter,setFilter] = useState(0);
  const groups = rankedModes.filter(mode=>!mode.typed);
  const failures = [find,type,others].filter(board=>board.data===false);
  return <div className="municipal-badges">
    <h2>{en ? 'Perfect maps' : 'Mapas perfeitos'}</h2>
    <p>{en ? 'Get every answer right in one competitive run to earn your first star.' :
      'Acerta todas as respostas numa partida competitiva para ganhar a primeira estrela.'}</p>
    {!user && !demo && available && <button className="secondary-button" onClick={onLogin}>{en ? 'Sign in' : 'Entrar'}</button>}
    <div className="badge-filters" role="group" aria-label={en?'Filter achievements':'Filtrar conquistas'}>
      {[{id:0,pt:'Todos',en:'All'},...groups].map(group=>
        <button key={group.id} aria-pressed={filter===group.id} onClick={()=>setFilter(group.id)}>{group[locale]}</button>)}
    </div>
    {failures.length>0 && <button className="secondary-button" onClick={()=>failures.forEach(board=>board.reload())}>
      {en?'Some scores unavailable. Retry':'Alguns resultados indisponíveis. Tentar novamente'}</button>}
    {groups.filter(group=>!filter||filter===group.id).map(group=>
      <section className="badge-family" key={group.id}>
        <h3>{group[locale]}</h3>
        <div className="badge-pair">
          {[group,rankedMode(group.other)].map(mode=>
            <BadgeSet key={mode.id+':'+user?.id} mode={mode} en={en} user={user} client={client}
              board={mode.municipal ? (mode.typed ? type : find) : others}/>)}
        </div>
      </section>)}
  </div>;
}
