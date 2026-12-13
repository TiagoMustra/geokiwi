import { lazy, Suspense, useMemo, useState } from 'react';
import { Icon } from '../components/Icon.jsx';
import SuggestionInput from '../components/SuggestionInput.jsx';
import { RankBadge } from '../components/KiwiRank.jsx';
import { dailyRankProgress } from '../lib/daily-ranks.js';
import { dailyQuestionText } from './question-text.js';
import { feedbackRevealTime, tierFor } from '../night/appearance.js';
import '../daily-ranking.css';
import '../quiz/quiz.css';
import './daily.css';

const ProximityMap = lazy(() => import('../components/ProximityMap.jsx'));
const searchKey = value => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const label = (names, locale) => names?.[locale] || names?.en || names?.pt || '';
const fmt = (value, locale) => new Intl.NumberFormat(locale, { maximumFractionDigits: value > 0 && value < 1 ? 2 : 1 }).format(value);
const percentLabel = (value, locale) => value > 0 && value < 0.01 ? '<0.01%' : fmt(value, locale) + '%';

function optionsFor(catalogue, kind, locale) {
  const countries = new Map(catalogue.map(row => [row.id, label(row.names, locale)]));
  return catalogue.filter(row => row.kind === kind || row.roles?.value?.includes(kind))
    .map(row => {
      // Use the current spelling even when the server catalogue still has a localized older name.
      const name = row.id === 'city-q23430' ? 'Ulaanbaatar' : label(row.names, locale);
      const region = kind === 'city' && countries.get(row.country_ids?.value?.[0]);
      const value = region ? name + ', ' + region : name;
      return { key: row.id, value, label: value, search: searchKey(value) };
    }).filter(option => option.value).sort((a, b) => a.value.localeCompare(b.value, locale));
}

function DailyPrompt({ question, locale }) {
  return <h2 className="daily-prompt">{dailyQuestionText(question, locale)}</h2>;
}

function AnswerForm({ game, question, position, locale, retro }) {
  const en = locale === 'en';
  const [text, setText] = useState('');
  const pool = useMemo(() => optionsFor(game.catalogue, question.answer_kind, locale), [game.catalogue, question.answer_kind, locale]);
  const key = searchKey(text);
  const suggestions = key ? pool.filter(option => option.search.startsWith(key)) : [];
  return <section className="daily-question quiz-question">
    {retro ? <div className="night-prompt-label" aria-hidden="true">{en ? 'Question' : 'Pergunta'} {position}</div>
      : <div className="quiz-question-meta"><span>{position}/5</span><span>{({
      easy: en ? 'Easy' : 'Fácil', medium: en ? 'Medium' : 'Média', hard: en ? 'Hard' : 'Difícil',
    })[question.difficulty]}</span></div>}
    <DailyPrompt question={question} locale={locale} />
    <form onSubmit={event => { event.preventDefault(); if (text.trim()) void game.submit(text.trim()); }}>
      <div className="daily-answer-form">
        <SuggestionInput id="daily-answer" label={en ? 'Your answer' : 'A tua resposta'} value={text} items={suggestions}
          placeholder={retro ? en ? 'Type a place…' : 'Escreve um local…' : undefined}
          maxLength={120} onChange={setText} disabled={game.busy} />
        <button className="primary-button" disabled={game.busy || !text.trim()}>{retro
          ? en ? 'Light' : 'Acender' : en ? 'Submit' : 'Enviar'}</button>
      </div>
      <button type="button" className="play-skip" disabled={game.busy} onClick={() => void game.submit(null)}>
        {en ? 'Skip' : 'Saltar'} <Icon name="arrow" size={13} />
      </button>
    </form>
    {game.issue && <p role="status" className="quiz-notice">{game.issue === 'ambiguous'
      ? en ? 'That name is ambiguous. Try the full name or select a suggestion.' : 'Esse nome é ambíguo. Tenta o nome completo ou escolhe uma sugestão.'
      : en ? 'Could not save your answer. Please try again.' : 'Não foi possível guardar a resposta. Tenta novamente.'}</p>}
  </section>;
}

function Feedback({ feedback, locale, onAdvance, retro }) {
  const en = locale === 'en';
  const name = label(feedback.names, locale) || feedback.submitted;
  const [mapOpen, setMapOpen] = useState(false);
  const reviewPoints = useMemo(() => Array.isArray(feedback.coordinates) ? [
    { coordinates: feedback.coordinates, correct: true, label: name },
  ] : null, [feedback.coordinates, name]);
  const map = reviewPoints && <div className="daily-feedback-map"><Suspense fallback={null}>
    <ProximityMap disabled reviewPoints={reviewPoints} />
  </Suspense></div>;
  const style = retro ? { '--answer-ink': tierFor(feedback.points)?.color, '--reveal': `${feedbackRevealTime(feedback.points)}ms` } : undefined;
  return <section className="daily-question quiz-answer-card" style={style}>
    <p role="status"><strong>+{feedback.points} {en ? 'points' : 'pontos'}</strong>{' · '}
      {feedback.skipped ? en ? 'Skipped' : 'Saltaste' : feedback.correct ? en ? 'Correct' : 'Certo' : en ? 'Incorrect' : 'Errado'}</p>
    {!retro && feedback.correct && feedback.points === 100 && <strong>One in a Krillion</strong>}
    {name && <h1>{name}</h1>}
    {feedback.estimated_percent != null && <p>{en
      ? `Estimate: only ${percentLabel(feedback.estimated_percent, locale)} of players would give this answer.`
      : `Estimativa: só ${percentLabel(feedback.estimated_percent, locale)} dos jogadores dariam esta resposta.`}</p>}
    {retro ? reviewPoints && <details className="night-feedback-map" onToggle={event => setMapOpen(event.currentTarget.open)}>
      <summary>{en ? 'Show on map' : 'Ver no mapa'}</summary>
      {mapOpen && map}
    </details> : map}
    <button className="primary-button" onClick={onAdvance}>{feedback.position === 5
      ? en ? 'See results' : 'Ver resultado' : en ? 'Next question' : 'Próxima pergunta'}</button>
  </section>;
}

function Result({ state, locale, onRanking, newRecord }) {
  const en = locale === 'en';
  const [shareNotice, setShareNotice] = useState('');
  const pattern = state.answers.map(answer => answer.skipped ? '⬜' : answer.correct ? '🟩' : '🟥').join('');
  async function share() {
    const text = `GeoKiwi Daily · ${state.date}\n${state.total}/${5 * state.max_per_answer}\n${pattern}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else await navigator.clipboard.writeText(text);
      setShareNotice(en ? 'Result ready to share.' : 'Resultado pronto para partilhar.');
    } catch (error) {
      if (error.name !== 'AbortError') setShareNotice(en ? 'Sharing is unavailable.' : 'Não foi possível partilhar.');
    }
  }
  return <section className="daily-question daily-result">
    <div className="results-score daily-result-score">
      <h1>{state.total} / {5 * state.max_per_answer}</h1>
      {newRecord && <span className="results-record-stamp" translate="no">{en ? 'NEW BEST' : 'NOVO RECORDE'}</span>}
    </div>
    <p aria-label={en ? 'Answer summary' : 'Resumo das respostas'}>{pattern}</p>
    <div className="daily-result-actions">
      <button className="primary-button" type="button" onClick={() => void share()}>{en ? 'Share' : 'Partilhar'}</button>
      {onRanking && <button className="daily-result-ranking" type="button" onClick={onRanking}>
        {en ? 'View leaderboard' : 'Ver classificação'}
      </button>}
    </div>
    <p role="status">{shareNotice}</p>
    {state.examples?.map(round => <details key={round.position}>
      <summary>{en ? 'Question' : 'Pergunta'} {round.position} · {state.answers[round.position - 1]?.points ?? 0} {en ? 'pts' : 'pontos'}</summary>
      <DailyPrompt question={state.questions[round.position - 1]} locale={locale} />
      <p>{en ? 'Your answer' : 'A tua resposta'} · {label(state.answers[round.position - 1]?.names, locale)
        || state.answers[round.position - 1]?.submitted || (en ? 'Skipped' : 'Saltaste')}</p>
      <div className="daily-example-grid">
        {['common','rare'].map(group => <div key={group}>
          <h3>{group === 'common' ? en ? 'Most common' : 'Mais comuns' : en ? 'Rarest' : 'Mais raras'}</h3>
          <ul>{round[group].map((item, index) => <li key={index}>{label(item.names, locale)} · {percentLabel(item.estimated_percent, locale)}</li>)}</ul>
        </div>)}
      </div>
      <small>{en ? 'Estimated percentages' : 'Percentagens estimadas'}</small>
    </details>)}
  </section>;
}

export default function DailyQuizView({ game, locale, retro = false, moving, dayNumber, onRanking }) {
  const [playing, setPlaying] = useState(retro);
  const en = locale === 'en';
  const { state, feedback, status } = game;
  const { streak, rank } = dailyRankProgress(game.daily?.current_streak);
  const done = state?.total != null;
  const date = state?.date ?? game.releasedDate;
  const title = dayNumber ? `${en ? 'Day' : 'Dia'} ${dayNumber}` : en ? 'Daily' : 'Diário';
  const position = (state?.answers.length ?? 0) + 1;
  const round = feedback?.position ?? Math.min(position, 5);
  const live = retro && status === 'ready' && playing;
  const asking = live && !done && !feedback;
  const showHeading = !retro || status === 'ready' || status === 'guest';
  const points = state?.total ?? state?.answers.reduce((sum, answer) => sum + answer.points, 0) ?? 0;
  return <main className={`daily-ranking-page daily-quiz accent-lime${!retro && playing ? ' is-playing' : ''}${live ? ' night-daily-live' : ' daily-lobby'}${asking ? ' night-daily-asking' : ''}`} aria-labelledby="daily-title" inert={moving || undefined}>
    <header className={showHeading ? 'daily-ranking-heading' : 'sr-only'}>
      <div><h1 id="daily-title">{title}</h1>{!retro && date && <time dateTime={date}>{date} · UTC</time>}</div>
      {!retro && game.hasAccount && <span className="daily-streak"><RankBadge rank={rank} size={32} />{en ? 'Streak' : 'Sequência'} {streak}</span>}
    </header>
    {live && <div className="night-daily-hud">
      <div className="night-daily-progress">
        <span>{en ? 'Round' : 'Ronda'} {round}/5</span>
        <div className="night-round-markers" aria-hidden="true">
          {state.questions.map((question, index) => <i key={question.id ?? index}
            style={{ '--round-color': tierFor(state.answers[index]?.points)?.color }}
            className={index === round - 1 ? 'current' : undefined} />)}
        </div>
      </div>
      <div className="night-daily-score"><span>{en ? 'Points' : 'Pontos'}</span><strong aria-live="polite">{points}</strong></div>
    </div>}
    {status === 'guest' && <div className="daily-status">
      <div className="daily-guest-actions">
        <button type="button" className="primary-button" disabled={game.guestBusy} onClick={async () => {
          if (await game.playAsGuest()) setPlaying(true);
        }}>{game.guestBusy ? en ? 'Starting…' : 'A começar…' : en ? 'Play as guest' : 'Jogar como convidado'}</button>
      </div>
      <p>{en ? 'Guest progress stays in this browser.' : 'O progresso de convidado fica neste navegador.'}</p>
      {game.issue && <p role="status">{game.issue === 'guest_disabled'
        ? en ? 'Guest play is not available on this server yet.' : 'O modo convidado ainda não está disponível neste servidor.'
        : en ? 'Could not start as a guest. Try again.' : 'Não foi possível jogar como convidado. Tenta novamente.'}</p>}
    </div>}
    {status === 'loading' && <p className="daily-status" role="status">{en ? 'Loading…' : 'A carregar…'}</p>}
    {['error','unavailable'].includes(status) && <div className="daily-status" role="status">
      <p>{status === 'error' ? en ? 'Could not load the Daily.' : 'Não foi possível carregar o Diário.'
        : en ? 'The Daily is not available yet.' : 'O Diário ainda não está disponível.'}</p>
      {status === 'error' && <button type="button" className={retro ? 'daily-reload' : 'secondary-button'} onClick={game.reload}>
        {en ? 'Try again' : 'Tentar novamente'}
      </button>}
    </div>}
    {status === 'ready' && !playing && <button type="button" className="primary-button" onClick={() => setPlaying(true)}>
      {done ? en ? 'See result' : 'Ver resultado' : position > 1 ? en ? 'Continue' : 'Continuar' : en ? 'Play Daily' : 'Jogar o Diário'}
    </button>}
    {status === 'ready' && playing && (feedback ? <Feedback key={feedback.position} feedback={feedback} locale={locale} onAdvance={game.advance} retro={retro} />
      : done ? <Result state={state} locale={locale} onRanking={onRanking} newRecord={game.newRecord} />
      : <AnswerForm key={state.date + ':' + position} question={state.questions[position - 1]} position={position} game={game} locale={locale} retro={retro} />)}
  </main>;
}
