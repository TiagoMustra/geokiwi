import {RaceProfile} from './MunicipalCompetition.jsx';
import { DailyStreak } from './KiwiRank.jsx';
import { useEffect, useMemo, useState } from 'react';
import { useAccount } from '../auth/AccountProvider.jsx';
import { getDailyGuestClient } from '../auth/client.js';
import { loadDailyRecord } from '../auth/remote.js';
import { readDailyGuest } from '../daily/guest-session.js';
import { countries, MODES, REGIONS } from '../data/index.js';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { summarizeStats } from '../lib/activity.js';

const filters = [
  { id: 'all', pt: 'Tudo', en: 'All' },
  { id: 'countries', pt: 'Países', en: 'Countries' },
  { id: 'capitals', pt: 'Capitais', en: 'Capitals' },
];

function DailyRecord() {
  const { client, user } = useAccount();
  const { locale } = useLocale();
  const en = locale === 'en';
  const viewer = user?.id;
  const [response, setResponse] = useState(null);
  const [request, setRequest] = useState(0);

  useEffect(() => {
    if (!client) return;
    const lookup = new AbortController();
    const { signal } = lookup;
    async function read() {
      try {
        const source = viewer ? client : getDailyGuestClient();
        const guest = !viewer && source ? await readDailyGuest(source.auth) : null;
        if (signal.aborted) return;
        const owner = viewer ?? guest?.id;
        const record = owner ? await loadDailyRecord(source, owner, signal) : null;
        if (!signal.aborted) setResponse({ client, viewer, request, record });
      } catch {
        if (!signal.aborted) setResponse({ client, viewer, request, failed: true });
      }
    }
    void read();
    return () => lookup.abort();
  }, [client, viewer, request]);

  const result = response?.client === client && response?.viewer === viewer && response?.request === request ? response : null;
  const record = result?.record;
  const date = record && new Intl.DateTimeFormat(en ? 'en' : 'pt-PT', {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(new Date(record.challenge_date + 'T00:00:00Z'));
  const info = !client || result?.failed ? en ? 'Score unavailable' : 'Recorde indisponível'
    : result ? en ? 'No completed Dailies yet' : 'Ainda sem Diários concluídos'
      : en ? 'Loading…' : 'A carregar…';

  return <section className="stats-daily-record" aria-labelledby="stats-daily-record-title">
    <div>
      <h2 id="stats-daily-record-title">{en ? 'Best Daily score' : 'Recorde do Diário'}</h2>
      {record ? <time dateTime={record.challenge_date}>{date}</time> : <p role="status">{info}</p>}
    </div>
    {record && <div className="stats-daily-score">
      <strong>{record.total_points}</strong><span>pts</span>
    </div>}
    {result?.failed && <button type="button" onClick={() => setRequest(value => value + 1)}>
      {en ? 'Retry' : 'Tentar novamente'}
    </button>}
  </section>;
}

function DestinationList({ title, id, rows, capitals, empty }) {
  const { locale, countryName, capitalName } = useLocale();
  const en = locale === 'en';
  return <section aria-labelledby={id}>
    <h2 className="stats-section-title" id={id}>{title}</h2>
    {rows.length ? <ol className="stats-destinations">
      {rows.map(({ country, correct, attempts }) => {
        const name = countryName(country);
        return <li key={country.id}>
          <img src={country.bandeira_url} alt="" loading="lazy" />
          <div className="stats-destination-name">
            <strong translate="no">{capitals ? capitalName(country) : name}</strong>
            {capitals && <small translate="no">{name}</small>}
          </div>
          <span className="stats-count" aria-hidden="true">{correct}/{attempts}</span>
          <span className="sr-only">{en ? `${correct} correct out of ${attempts} attempts` : `${correct} acertos em ${attempts} tentativas`}</span>
        </li>;
      })}
    </ol> : <p className="stats-empty-text">{empty}</p>}
  </section>;
}

export default function Statistics({ activity, active }) {
  const { daily } = useAccount();
  const { locale, t } = useLocale();
  const en = locale === 'en';
  const [filter, setFilter] = useState('all');
  const stats = useMemo(() => summarizeStats(activity, countries, filter), [activity, filter]);
  const mode = filters.some(item => item.id === filter) ? '' : filter;
  const capitals = ['capitals', '3', '4'].includes(filter);
  const strengths = stats.strongest.filter(row => row.correct > row.attempts / 2).slice(0, 10);
  const strengthIds = new Set(strengths.map(row => row.country.id));
  const toPractice = stats.weakest.filter(row => !strengthIds.has(row.country.id)).slice(0, 10);
  const continents = REGIONS.filter(region => region.id !== 'mundo').map(region => ({
    ...stats.continents.find(row => row.id === region.id),
    name: region.name,
  })).sort((a, b) => (b.accuracy ?? -1) - (a.accuracy ?? -1) || b.attempts - a.attempts);
  const rankedContinents = continents.filter(row => row.attempts >= 3);
  const strongest = rankedContinents[0];
  const weakest = rankedContinents.at(-1);

  return <div className="stats-page">
    {active && <DailyRecord />}
    {active && daily && <DailyStreak daily={daily}/>}
    {active && <RaceProfile/>}
    <div className="stats-filters">
      <div role="group" aria-label={en ? 'Filter game statistics' : 'Filtrar estatísticas de jogo'}>
        {filters.map(item => <button key={item.id} type="button" aria-pressed={filter === item.id}
          onClick={() => setFilter(item.id)}>{item[locale]}</button>)}
      </div>
      <label>{en ? 'BY GAME' : 'POR JOGO'}
        <select value={mode} onChange={event => setFilter(event.target.value || 'all')}>
          <option value="">{en ? 'All games' : 'Todos os jogos'}</option>
          {MODES.map(item => <option value={item.id} key={item.id}>{t(item.title)}</option>)}
        </select>
      </label>
    </div>
    <div className="stats-insights">
      <DestinationList id="stats-strengths" title={en ? 'Strengths' : 'Pontos fortes'} rows={strengths}
        capitals={capitals} empty={en ? 'No strengths to show yet.' : 'Ainda sem pontos fortes.'} />
      <DestinationList id="stats-practice" title={en ? 'To practise' : 'Para treinar'} rows={toPractice}
        capitals={capitals} empty={en ? 'No places to review yet.' : 'Ainda sem destinos para rever.'} />
    </div>
    <section aria-labelledby="stats-continents">
      <h2 className="stats-section-title" id="stats-continents">{en ? 'By continent' : 'Por continente'}</h2>
      <ol className="stats-continents">{continents.map(performance => {
        const { id, name, attempts, correct, accuracy } = performance;
        const strong = performance === strongest && accuracy > .5;
        const practice = performance === weakest && weakest.accuracy < strongest.accuracy;
        return <li key={id}>
          <span className="stats-continent-name">
            {t(name)}
            {strong && <small>{en ? 'Strength' : 'Ponto forte'}</small>}
            {practice && <small>{en ? 'To practise' : 'Para treinar'}</small>}
          </span>
          {attempts > 0 ? <>
            <span className="stats-continent-track" aria-hidden="true"><i style={{ width: `${100 * accuracy}%` }} /></span>
            <span className="stats-count" aria-hidden="true">{correct}/{attempts}</span>
            <span className="sr-only">{en ? `${correct} correct out of ${attempts} attempts` : `${correct} acertos em ${attempts} tentativas`}</span>
          </> : <span className="stats-no-attempts">{en ? 'No answers yet' : 'Sem respostas'}</span>}
        </li>;
      })}</ol>
    </section>
  </div>;
}
