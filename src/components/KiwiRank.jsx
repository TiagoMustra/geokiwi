import StreakEmblem from "./StreakEmblem.jsx";
import { DAILY_RANKS, dailyRankProgress } from '../lib/daily-ranks.js';
import { useLocale } from '../i18n/LocaleContext.jsx';

export function RankBadge({ rank, size = 56 }) {
  const index = DAILY_RANKS.findIndex(item => item.id === rank?.id);
  if (index < 0) return null;
  return <StreakEmblem step={index} size={size}/>;
}

function formatDays(count,en) {
  return `${count} ${en ? count === 1 ? 'day' : 'days' : count === 1 ? 'dia' : 'dias'}`;
}

export function DailyStreak({ daily }) {
  const { locale } = useLocale(), en = locale === 'en';
  const { rank, streak, next, remaining, progress } = dailyRankProgress(daily.current_streak);
  return <section className="profile-rank" aria-labelledby="profile-rank-title">
    <div className="profile-rank-current">
      {rank && <RankBadge rank={rank} size={48}/>}
      <div><h2 id="profile-rank-title">{en ? 'Daily streak' : 'Sequência diária'}</h2>
        <span>{formatDays(streak,en)}{rank && ' · ' + rank[locale]}</span></div>
      <div className="profile-best-streak"><span>{en ? 'Best streak' : 'Melhor sequência'}</span>
        <b>{formatDays(daily.best_streak ?? 0,en)}</b></div>
    </div>
    {next && <>
      <div className="profile-rank-track" role="progressbar" aria-label={next[locale]}
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(progress*100)}>
        <span style={{width:`${progress*100}%`}}/></div>
      <p className="profile-rank-note">{formatDays(remaining,en)} {en ? 'until' : 'até'} {next[locale]}</p>
    </>}
  </section>;
}

export function StreakAchievements({ daily, loading, guest }) {
  const { locale } = useLocale(), en = locale === 'en';
  const best = dailyRankProgress(daily?.best_streak);
  return <section className="profile-rank" aria-labelledby="streak-awards">
    <h2 id="streak-awards">{en ? 'Daily streak' : 'Sequência diária'}</h2>
    <ol className="profile-rank-grid">
      {DAILY_RANKS.map((item,i) => <li className="profile-panel" key={item.id} data-earned={Boolean(daily && i <= best.index)}>
        <RankBadge rank={item} size={72}/><strong>{item[locale]}</strong>
        <small>{formatDays(item.minDays,en)}</small>
        {daily && <small>{i <= best.index ? (en?'Earned':'Conquistado') : (en?'Locked':'Bloqueado')}</small>}
      </li>)}
    </ol>
    <p className="profile-rank-note">{guest ? (en?'Sign in to track your Daily streak.':'Entra na tua conta para acompanhar a sequência diária.')
      : loading ? (en?'Loading…':'A carregar…') : !daily ? (en?'Streak unavailable.':'Sequência indisponível.')
      : en ? 'Complete the Daily on consecutive days. You keep every badge you earn.'
      : 'Conclui o Diário em dias seguidos. Os emblemas que conquistares ficam contigo.'}</p>
  </section>;
}
