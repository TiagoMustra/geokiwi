import { DAILY_RANKS, dailyRankProgress } from '../lib/daily-ranks.js';
import { useLocale } from '../i18n/LocaleContext.jsx';

export function RankBadge({ rank, size = 56 }) {
  const index = DAILY_RANKS.findIndex(item => item.id === rank?.id);
  if (index < 0) return null;
  return <span className="kiwi-rank-badge" aria-hidden="true" style={{ width: size, height: size, backgroundPosition: `${index * 20}% 50%` }} />;
}

export default function KiwiRank({ daily, loading = false, guest }) {
  const { locale } = useLocale(), en = locale === 'en';
  const { rank, streak, next, remaining, progress, index } = dailyRankProgress(daily?.current_streak);
  const name = item => item?.[en ? 'en' : 'pt'];
  const days = count => `${count} ${en ? count === 1 ? 'day' : 'days' : count === 1 ? 'dia' : 'dias'}`;
  return <section className="profile-rank" aria-labelledby="profile-rank-title">
    <div className="profile-panel profile-rank-summary">
      <h2 id="profile-rank-title">{en ? 'Daily streak' : 'Sequência diária'}</h2>
      {daily ? <>
        <div className="profile-rank-current">
          {rank && <RankBadge rank={rank} size={66} />}
          <div><strong>{rank ? name(rank) : en ? 'No rank yet' : 'Ainda sem escalão'}</strong><small>{days(streak)}</small></div>
          <div className="profile-best-streak"><span>{en ? 'Best streak' : 'Melhor sequência'}</span><b>{days(daily.best_streak ?? 0)}</b></div>
        </div>
        <div className="profile-rank-track" role="progressbar" aria-label={en ? 'Progress to the next rank' : 'Progresso para o próximo escalão'}
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(progress * 100)}><span style={{ width: `${progress * 100}%` }} /></div>
        <p className="profile-rank-note">{next
          ? en ? `${days(remaining)} to reach ${name(next)}` : `Faltam ${days(remaining)} para ${name(next)}`
          : en ? 'Highest rank reached' : 'Escalão máximo alcançado'}</p>
      </> : <p className="profile-rank-note" role="status">{guest
        ? en ? 'Sign in to track your Daily rank.' : 'Entra na tua conta para acompanhar o escalão do Diário.'
        : loading ? en ? 'Loading your streak…' : 'A carregar a sequência…'
          : en ? 'Your streak is currently unavailable.' : 'A tua sequência está indisponível.'}</p>}
    </div>
    <h3>{en ? 'Rank ladder' : 'Escalões'}</h3>
    <ol className="profile-rank-grid">
      {DAILY_RANKS.map((item, i) => {
        const nextRank = DAILY_RANKS[i + 1];
        const range = nextRank ? `${item.minDays}–${nextRank.minDays - 1}` : `${item.minDays}+`;
        return <li className="profile-panel" key={item.id} aria-current={i === index ? 'true' : undefined}>
          <RankBadge rank={item} size={66} /><strong>{name(item)}</strong><small>{range} {en ? 'days' : 'dias'}</small>
        </li>;
      })}
    </ol>
    <p className="profile-rank-note">{en
      ? 'Complete the Daily on consecutive days to grow your kiwi.'
      : 'Conclui o Diário em dias consecutivos para evoluir o teu kiwi.'}</p>
  </section>;
}
