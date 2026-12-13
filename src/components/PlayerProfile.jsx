import {RaceProfile} from './MunicipalCompetition.jsx';
import { useEffect, useRef, useState } from 'react';
import { useAccount } from '../auth/AccountProvider.jsx';
import Avatar from '../auth/Avatar.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { COSMETIC_OPTIONS } from '../lib/profile-cosmetics.js';
import { paintKiwiPreview } from '../night/scenery.js';
import { Icon } from './Icon.jsx';
import KiwiRank from './KiwiRank.jsx';
import Statistics from './Statistics.jsx';
import '../profile.css';

const tabs = [
  { id: 'statistics', pt: 'Estatísticas', en: 'Statistics' },
  { id: 'ranks', pt: 'Escalões', en: 'Ranks' },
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

function Cosmetics({ locale, avatar, equipped, onEquip }) {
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
    {!stored && <p className="profile-rank-note" role="status">{en
      ? 'This choice is saved for this session.'
      : 'A escolha fica guardada nesta sessão.'}</p>}
  </div>;
}

export default function PlayerProfile({ activity, onBack, onEdit, equipped, frame, onEquip, children }) {
  const { locale } = useLocale();
  const { user, profile, available, daily, dailyLoading } = useAccount();
  const en = locale === 'en';
  const [activeTab, setActiveTab] = useState(tabs[0].id);
  const heading = useRef(null);
  const tabList = useRef(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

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

  const name = profile?.display_name || (user ? en ? 'Explorer' : 'Explorador' : en ? 'Guest' : 'Convidado');
  const settingsLabel = en ? 'Edit profile' : 'Editar perfil';
  return <main className="player-profile accent-lime" aria-labelledby="player-profile-title">
    <button className="profile-back" type="button" onClick={onBack}>
      <Icon name="back" size={14} />{en ? 'Home' : 'Início'}
    </button>
    <header className="profile-panel player-profile-heading">
      <Avatar src={profile?.avatar_url} size={54} frame={frame} />
      <div>
        <h1 id="player-profile-title" ref={heading} tabIndex={-1}>{en ? 'Profile' : 'Perfil'}</h1>
        <p translate="no">{name}</p>
      </div>
      {available && <button className="profile-settings" type="button" onClick={onEdit} aria-haspopup="dialog"
        aria-label={user ? settingsLabel : undefined} title={user ? settingsLabel : undefined}>
        {user ? <Icon name="settings" size={18} /> : en ? 'Sign in' : 'Entrar'}
      </button>}
    </header>
    <div className="profile-tabs" role="tablist" aria-label={en ? 'Profile' : 'Perfil'} ref={tabList}>
      {tabs.map((tab, index) => <button key={tab.id} type="button" role="tab" id={`profile-tab-${tab.id}`}
        aria-controls={`profile-panel-${tab.id}`} aria-selected={activeTab === tab.id} tabIndex={activeTab === tab.id ? 0 : -1}
        onClick={() => setActiveTab(tab.id)} onKeyDown={event => moveTab(event, index)}>{tab[locale]}</button>)}
    </div>
    <div className="profile-tab-panel" role="tabpanel" id="profile-panel-statistics" aria-labelledby="profile-tab-statistics" tabIndex={0} hidden={activeTab !== 'statistics'}>
      {activeTab === 'statistics' && <RaceProfile/>}
      <Statistics activity={activity} active={activeTab === 'statistics'} />
    </div>
    <div className="profile-tab-panel" role="tabpanel" id="profile-panel-ranks" aria-labelledby="profile-tab-ranks" tabIndex={0} hidden={activeTab !== 'ranks'}>
      <KiwiRank daily={daily} loading={dailyLoading} guest={!user} />
    </div>
    <div className="profile-tab-panel" role="tabpanel" id="profile-panel-cosmetics" aria-labelledby="profile-tab-cosmetics" tabIndex={0} hidden={activeTab !== 'cosmetics'}>
      <Cosmetics locale={locale} avatar={profile?.avatar_url} equipped={equipped} onEquip={onEquip} />
    </div>
    {children}
  </main>;
}
