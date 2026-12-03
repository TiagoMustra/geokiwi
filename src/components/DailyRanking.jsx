import { useEffect, useRef, useState } from 'react';
import { useAccount } from '../auth/AccountProvider.jsx';
import { loadDailyLeaderboard } from '../auth/remote.js';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { Icon } from './Icon.jsx';
import '../daily/leaderboard.css';

export default function DailyRanking({ onBack }) {
  const { locale } = useLocale();
  const { client, user } = useAccount();
  const heading = useRef(null);
  const en = locale === 'en';
  const [period, setPeriod] = useState('today');
  const [reply, setReply] = useState(null);
  const [refresh, setRefresh] = useState(0);
  const viewer = user?.id;
  const weekly = period === 'week';

  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

  useEffect(() => {
    if (!client) return;
    const request = new AbortController();
    async function readBoard() {
      let result = { status: 'error' };
      try {
        const data = await loadDailyLeaderboard(client, period, request.signal);
        result = data ? { status: 'ready', rows: data.rows } : { status: 'unavailable' };
      } catch {
        // The retry action also handles network errors.
      }
      if (!request.signal.aborted) setReply({ ...result, period, viewer, refresh });
    }
    void readBoard();
    return () => request.abort();
  }, [client, period, viewer, refresh]);

  const current = reply?.period === period && reply?.viewer === viewer && reply?.refresh === refresh ? reply : null;
  const status = client ? current?.status ?? 'loading' : 'unavailable';
  const rows = current?.rows ?? [];
  const periodLabel = weekly ? en ? 'This week' : 'Esta semana' : en ? 'Today' : 'Hoje';
  const messages = en ? {
    loading: 'Loading the leaderboard…',
    unavailable: 'The leaderboard isn’t available yet.',
    error: 'Couldn’t load the leaderboard.',
    empty: 'No results on the leaderboard yet.',
  } : {
    loading: 'A carregar a classificação…',
    unavailable: 'A classificação ainda não está disponível.',
    error: 'Não foi possível carregar a classificação.',
    empty: 'Ainda não há resultados na classificação.',
  };

  return <main className="daily-leaderboard accent-lime" aria-labelledby="daily-leaderboard-title">
    <button className="leaderboard-back" type="button" onClick={onBack}>
      <Icon name="back" size={14} />{en ? 'Back to Daily' : 'Voltar ao Diário'}
    </button>
    <header className="leaderboard-header">
      <h1 id="daily-leaderboard-title" ref={heading} tabIndex={-1}>{en ? 'Daily leaderboard' : 'Classificação do Diário'}</h1>
      <div className="leaderboard-periods" role="group" aria-label={en ? 'Leaderboard period' : 'Período da classificação'}>
        <button type="button" aria-pressed={!weekly} onClick={() => setPeriod('today')}>{en ? 'Today' : 'Hoje'}</button>
        <button type="button" aria-pressed={weekly} onClick={() => setPeriod('week')}>{en ? 'This week' : 'Esta semana'}</button>
      </div>
    </header>
    {status === 'ready' && rows.length > 0 ? <table className="leaderboard-table">
      <caption className="sr-only">{periodLabel}</caption>
      <thead><tr>
        <th scope="col">#</th>
        <th scope="col">{en ? 'Player' : 'Jogador'}</th>
        <th scope="col">{en ? 'Points' : 'Pontos'}</th>
      </tr></thead>
      <tbody>{rows.map((entry, index) => <tr key={`${entry.position}-${index}`} className={entry.is_you ? 'leaderboard-self' : undefined}>
        <td>{entry.position}</td>
        <th scope="row">
          <span translate="no">{entry.display_name}</span>
          {entry.is_you && <span className="sr-only">{en ? ' (you)' : ' (tu)'}</span>}
        </th>
        <td>{entry.points}</td>
      </tr>)}</tbody>
    </table> : <div className="leaderboard-message">
      <p role="status">{messages[status === 'ready' ? 'empty' : status]}</p>
      {status === 'error' && <button type="button" onClick={() => setRefresh(value => value + 1)}>
        {en ? 'Retry' : 'Tentar novamente'}
      </button>}
    </div>}
  </main>;
}
