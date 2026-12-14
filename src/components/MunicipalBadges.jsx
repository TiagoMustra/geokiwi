import { useState } from 'react';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { useAccount } from '../auth/AccountProvider.jsx';
import { demo, raceTime } from '../lib/municipal-race.js';
import { shownTier, unlockedTier, preferenceKey } from '../lib/municipal-badges.js';
import { useBoard } from './useBoard.js';

const awards = [
  { pt:'Kiwi verde', en:'Green kiwi', goal:'308/308', colors:['#bcec78','#689f46','#f1ffb3','#244630'] },
  { pt:'Kiwi dourado', en:'Golden kiwi', goal:'< 20 min', colors:['#ffd361','#c98431','#fff6a6','#6e3e1a'] },
  { pt:'Kiwi diamante', en:'Diamond kiwi', goal:'< 15 min', colors:['#88eaff','#4e86e7','#f2ffff','#204878'] },
];

export function KiwiBadge({ tier, size = 20 }) {
  const { locale } = useLocale();
  const award = awards[tier - 1];
  if (!award) return null;
  const [a,b,c,d] = award.colors;
  return <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges"
    className="kiwi-badge" role="img" aria-label={award[locale]} style={{color:a}}>
    <title>{award[locale]} · {award.goal}</title>
    <path fill={b} d="M4 0h8v2h2v2h2v8h-2v2h-2v2H4v-2H2v-2H0V4h2V2h2z"/>
    <path fill={a} d="M4 1h8v2h2v9h-2v2H4v-2H2V3h2z"/>
    <path fill={c} d="M4 1h6v1H4v2H3V3h1zM6 5h4v1h1v4h-1v1H6v-1H5V6h1z"/>
    <path fill={d} d="M7 3h2v1H7zM4 4h1v2H4zm7 0h1v2h-1zM3 7h1v2H3zm9 0h1v2h-1zM4 10h1v2H4zm7 0h1v2h-1zM7 12h2v1H7z"/>
  </svg>;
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
          <KiwiBadge tier={i+1} size={44}/>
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
    <p>{en ? 'Get all 308 municipalities right in one competitive run. Finish faster to unlock gold and diamond.' :
      'Acerta os 308 concelhos numa só partida competitiva. Termina mais depressa para desbloquear o ouro e o diamante.'}</p>
    {!user && !demo && available && <button className="secondary-button" onClick={onLogin}>{en ? 'Sign in' : 'Entrar'}</button>}
    {[false,true].map(typed => <BadgeSet key={String(typed) + user?.id} typed={typed} en={en} user={user} client={client}/>)}
  </div>;
}
