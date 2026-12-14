import { Portrait, PublicResults } from './BoardPlayer.jsx';
import MunicipalBadges from './MunicipalBadges.jsx';
import PageHeading from './PageHeading.jsx';
import { useEffect, useRef, useState } from 'react';
import { useAccount } from '../auth/AccountProvider.jsx';
import Avatar from '../auth/Avatar.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { COSMETIC_OPTIONS, cosmeticFor } from '../lib/profile-cosmetics.js';
import { paintKiwiPreview } from '../night/scenery.js';
import { Icon } from './Icon.jsx';
import { StreakAchievements } from './KiwiRank.jsx';
import Statistics from './Statistics.jsx';
import '../profile.css';

const profileTabs = [
  { id: 'statistics', pt: 'Estatísticas', en: 'Statistics' },
  { id: 'achievements', pt: 'Conquistas', en: 'Achievements' },
  { id: 'cosmetics', pt: 'Cosméticos', en: 'Cosmetics' },
];
const cosmeticGroups = [
  { slot: 'frame', pt: 'Molduras do perfil', en: 'Profile frames' },
  { slot: 'hat', pt: 'Chapéus do kiwi', en: 'Kiwi hats' },
  { slot: 'scarf', pt: 'Cachecóis e lenços', en: 'Kiwi neckwear' },
];

function KiwiPreview({ scarf, hat }) {
  const canvas = useRef(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (ctx) paintKiwiPreview(ctx, scarf, hat);
  }, [scarf, hat]);
  return <canvas ref={canvas} className="cosmetic-kiwi-preview" width={32} height={24} aria-hidden="true" />;
}

function CosmeticIdea({ en, onLogin }) {
  const { client, user, ready } = useAccount();
  const [idea, setIdea] = useState('');
  const [status, setStatus] = useState('idle');
  const sending = status === 'sending';
  const notice = {
    idle: en ? 'Up to 3 private suggestions a day.' : 'Até 3 sugestões privadas por dia.',
    sent: en ? 'Thanks! Your idea was sent.' : 'Obrigado! A tua ideia foi enviada.',
    last: en ? 'Sent! That was your third suggestion today.' : 'Enviada! Foi a tua terceira sugestão de hoje.',
    limit: en ? 'Daily limit reached.' : 'Já enviaste 3 sugestões hoje.',
    error: en ? 'Could not confirm delivery. Your draft is still here.' : 'Não foi possível confirmar o envio. Mantivemos o teu texto.',
    unavailable: en ? 'Suggestions are unavailable.' : 'Sugestões indisponíveis de momento.',
  };
  async function submit(event) {
    event.preventDefault();
    if (!user) return onLogin();
    if (!idea.trim() || sending) return;
    setStatus('sending');
    try {
      const { data, error } = await client.rpc('submit_cosmetic_idea', { p_idea: idea.trim() });
      if (error || ![-1, 0, 1, 2].includes(data)) throw new Error();
      if (data === -1) return setStatus('limit');
      setIdea('');
      setStatus(data === 0 ? 'last' : 'sent');
    } catch {
      setStatus('error');
    }
  }
  return <form className="cosmetic-idea profile-panel" onSubmit={submit}>
    <h2>{en ? 'Suggest a cosmetic' : 'Sugerir um cosmético'}</h2>
    <label htmlFor="cosmetic-idea">{en ? 'What would you like to see in GeoKiwi?' : 'O que gostavas de ver no GeoKiwi?'}</label>
    <textarea id="cosmetic-idea" value={idea} disabled={sending} onChange={event => {
      setIdea(event.target.value);
      if (status !== 'limit') setStatus('idle');
    }} maxLength={400} placeholder={en ? 'A sunflower hat for the kiwi…' : 'Um chapéu de girassol para o kiwi…'} />
    <div><button type="submit" disabled={!client || !ready || sending || Boolean(user && !idea.trim())}>
      {!user ? (en ? 'Sign in to suggest' : 'Entrar para sugerir') : sending ? (en ? 'Sending…' : 'A enviar…') :
        (en ? 'Send idea' : 'Enviar ideia')} <Icon name="arrow" size={15}/>
    </button><small>{idea.length}/400</small></div>
    <p role="status">{notice[client ? status : 'unavailable']}</p>
  </form>;
}

function Cosmetics({ locale, avatar, equipped, onEquip, onLogin }) {
  const [stored, setStored] = useState(true);
  const en = locale === 'en';
  return <div className="profile-cosmetics">
    {cosmeticGroups.map(({ slot, [locale]: title }) => <section key={slot} aria-labelledby={`cosmetics-${slot}-title`}>
      <h2 id={`cosmetics-${slot}-title`}>{title}</h2>
      <div className="cosmetics-grid" role="group" aria-labelledby={`cosmetics-${slot}-title`}>
        {COSMETIC_OPTIONS[slot].map(item => {
          const active = equipped[slot] === item.id;
          return <button type="button" className="profile-panel cosmetic-choice" aria-pressed={active} key={item.id}
            onClick={() => setStored(onEquip(slot, item.id))}>
            <span className="cosmetic-preview" aria-hidden="true">
              {slot === 'frame' ? <Avatar src={avatar} size={48} frame={item.color} /> : <KiwiPreview scarf={slot === 'scarf' ? item : COSMETIC_OPTIONS.scarf.find(s => s.id === equipped.scarf)}
                hat={slot === 'hat' ? item.id : equipped.hat} />}
            </span>
            <strong>{item[locale]}</strong>
            <small>{active ? en ? 'Equipped' : 'Equipado' : en ? 'Equip' : 'Equipar'}</small>
          </button>;
        })}
      </div>
    </section>)}
    <CosmeticIdea en={en} onLogin={onLogin}/>
    {!stored && <p className="profile-rank-note" role="status">{en
      ? 'This choice is saved for this session.'
      : 'A escolha fica guardada nesta sessão.'}</p>}
  </div>;
}

export default function PlayerProfile({ visitor, board, outfitFailed, activity, onBack, onEdit, equipped, frame, onEquip, children }) {
  const { locale } = useLocale();
  const { user, profile, available, daily, dailyLoading } = useAccount();
  const en = locale === 'en';
  const tabs = visitor ? profileTabs.slice(0,2) : profileTabs;
  const outfit = visitor || equipped;
  const [activeTab, setActiveTab] = useState(tabs[0].id);
  const tabList = useRef(null);

  function moveTab(event, index) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const last = tabs.length - 1;
    const next = {
      ArrowLeft: index === 0 ? last : index - 1,
      ArrowRight: index === last ? 0 : index + 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActiveTab(tabs[next].id);
    tabList.current.children[next].focus();
  }

  const name = visitor?.display_name || profile?.display_name || (user ? en ? 'Explorer' : 'Explorador' : en ? 'Guest' : 'Convidado');
  const settingsLabel = en ? 'Edit profile' : 'Editar perfil';
  return <main className="player-profile accent-lime" aria-labelledby="player-profile-title">
    <PageHeading id="player-profile-title" title={en ? 'Profile' : 'Perfil'} onBack={onBack} backLabel={visitor && (en ? 'Back to leaderboards' : 'Voltar às classificações')}>
      {!visitor && available && <button className="profile-settings" type="button" onClick={onEdit} aria-haspopup="dialog"
        aria-label={user ? settingsLabel : undefined} title={user ? settingsLabel : undefined}>
        {user ? <Icon name="profileGear" size={28} /> : en ? 'Sign in' : 'Entrar'}
      </button>}
    </PageHeading>
    <div className="player-profile-heading">
      {visitor ? <Portrait row={visitor}/> : <Avatar src={profile?.avatar_url} size={88} frame={frame} />}
      <strong translate="no">{name}</strong>
      <div className="profile-mascot" role="img" aria-label={`Kiwi · ${cosmeticFor('hat',outfit.hat)[locale]} · ${cosmeticFor('scarf',outfit.scarf)[locale]}`}>
        <KiwiPreview hat={cosmeticFor('hat',outfit.hat).id} scarf={cosmeticFor('scarf',outfit.scarf)}/>
      </div>
    </div>
    <div className="profile-tabs" role="tablist" aria-label={en ? 'Profile' : 'Perfil'} ref={tabList}>
      {tabs.map((tab, index) => <button key={tab.id} type="button" role="tab" id={`profile-tab-${tab.id}`}
        aria-controls={`profile-panel-${tab.id}`} aria-selected={activeTab === tab.id} tabIndex={activeTab === tab.id ? 0 : -1}
        onClick={() => setActiveTab(tab.id)} onKeyDown={event => moveTab(event, index)}>{tab[locale]}</button>)}
    </div>
    <div className="profile-tab-panel" role="tabpanel" id="profile-panel-statistics" aria-labelledby="profile-tab-statistics" tabIndex={0} hidden={activeTab !== 'statistics'}>
      {visitor ? <PublicResults row={visitor} board={board} locale={locale}/> :
        <Statistics activity={activity} active={activeTab === 'statistics'} />}
    </div>
    <div className="profile-tab-panel" role="tabpanel" id="profile-panel-achievements" aria-labelledby="profile-tab-achievements" tabIndex={0} hidden={activeTab !== 'achievements'}>
      {visitor ? <PublicResults row={visitor} board={board} locale={locale} achievements/> : activeTab === 'achievements' && <><MunicipalBadges onLogin={onEdit}/><StreakAchievements daily={daily} loading={dailyLoading} guest={!user}/></>}
    </div>
    {!visitor && <div className="profile-tab-panel" role="tabpanel" id="profile-panel-cosmetics" aria-labelledby="profile-tab-cosmetics" tabIndex={0} hidden={activeTab !== 'cosmetics'}>
      <>{outfitFailed && <p role="alert">{en ? 'Could not sync your public kiwi. Choose an item to retry.' : 'O kiwi público não foi atualizado. Escolhe um acessório para tentar novamente.'}</p>}
      <Cosmetics onLogin={onEdit} locale={locale} avatar={profile?.avatar_url} equipped={equipped} onEquip={onEquip} /></>
    </div>}
    {children}
  </main>;
}
