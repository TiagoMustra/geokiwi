import { useState } from 'react';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { useAccount } from '../auth/AccountProvider.jsx';
import { demo, raceTime } from '../lib/municipal-race.js';
import { shownTier, unlockedTier, preferenceKey } from '../lib/municipal-badges.js';
import { useBoard } from './useBoard.js';

import MunicipalEmblem, { awards } from './MunicipalEmblem.jsx';

export function MunicipalCardBadge({ typed, children }) {
  const { user } = useAccount();
  if (!demo && !user) return children;
  return <EarnedBadge key={demo ? 'demo' : user.id} typed={typed} fallback={children}/>;
}

function EarnedBadge({ typed, fallback }) {
  const { data } = useBoard(typed);
  const own = data && data.find(row => row.is_you);
  // The card shows personal progress even if the public badge is hidden.
  const tier = unlockedTier(own);
  return tier ? <MunicipalEmblem typed={typed} tier={tier} size={68}/> : fallback;
}

function BadgeSet({ typed, en, user, client }) {
  const { data, reload } = useBoard(typed);
  const [choice, setChoice] = useState(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const me = data && data.find(row => row.is_you);
  const level = unlockedTier(me);
  const selected = choice ?? shownTier(me);
  const remote = me && me.badge != null && !demo;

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
    <h3>{typed ? (en ? 'Type' : 'Escrever') : (en ? 'Find' : 'Encontrar')}
      {me && <span>{me.hits}/308 · {raceTime(me.elapsed_ms)}</span>}
    </h3>
    {data === false ? <button className="secondary-button" onClick={reload}>{en ? 'Retry' : 'Tentar novamente'}</button> :
      <div className="badge-grid">
        {awards.map((award, i) => <button key={award.en} disabled={saving || level <= i}
          aria-pressed={selected === i+1} onClick={() => equip(i+1)}>
          <MunicipalEmblem typed={typed} tier={i+1} size={88}/>
          <strong>{en ? award.en : award.pt}</strong>
          <span>{award.goal}</span>
          <small>{level <= i ? (en ? 'Locked' : 'Bloqueado') : selected === i+1 ?
            (en ? 'Equipped' : 'Equipado') : (en ? 'Equip' : 'Equipar')}</small>
        </button>)}
      </div>}
    {level > 0 && <div className="badge-options">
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
  return <div className="municipal-badges">
    <h2>{en ? 'Perfect map' : 'Mapa perfeito'}</h2>
    <p>{en ? 'Get all 308 municipalities right in one competitive run. Beat 20 minutes for two stars or 15 for three.' :
      'Acerta os 308 concelhos numa só partida competitiva. Ganha duas estrelas em menos de 20 minutos ou três em menos de 15.'}</p>
    {!user && !demo && available && <button className="secondary-button" onClick={onLogin}>{en ? 'Sign in' : 'Entrar'}</button>}
    {[false,true].map(typed => <BadgeSet key={String(typed) + user?.id} typed={typed} en={en} user={user} client={client}/>)}
  </div>;
}
