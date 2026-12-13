import { useLocale } from '../i18n/LocaleContext.jsx';
import { Icon } from './Icon.jsx';
import { longestCorrectStreak } from '../lib/game.js';

export default function ResultsScreen({ summary, title, context, score, correct, total, mistakes, answers, onRetry, onReplay, onExit, map, mapNote = 'Vermelho: erros · Verde: acertos', newRecord = false, children, allowReview = true, showStreak = true, prominentScore = false }) {
  const {locale}=useLocale();
  const formatScore = value => value.toLocaleString(locale === 'en' ? 'en-GB' : 'pt-PT');
  return <main className={`results-page clean-results accent-lime ${prominentScore?'results-score-prominent':''}`}><div className="results-shell">
    <header className="results-heading"><p>PARTIDA CONCLUÍDA</p><h1>{title}</h1>{context && <span>{context}</span>}</header>
    {summary ?? <dl className={`results-metrics${showStreak || prominentScore ? '' : ' results-metrics-three'}`} aria-label={locale === 'en' ? 'Match result' : 'Resultado da partida'}>
      <div className="results-score">
        <dt>Pontos</dt>
        <dd>
          <strong>{formatScore(score)}{prominentScore && <small> / {formatScore(total * 100)}</small>}</strong>
          {newRecord && <span className="results-record-stamp" lang={locale === 'en' ? 'en' : 'pt-PT'} translate="no">
            {locale === 'en' ? 'NEW BEST' : 'NOVO RECORDE'}
          </span>}
        </dd>
      </div>
      {!prominentScore && <div><dt>Acertos</dt><dd><strong>{correct}<small>/{total}</small></strong></dd></div>}
      <div><dt>{allowReview ? 'A rever' : locale === 'en' ? 'Average per round' : 'Média por ronda'}</dt>
        <dd><strong>{allowReview ? mistakes : Math.round(score / Math.max(1, total))}{!allowReview && <small>/100</small>}</strong></dd></div>
      {showStreak && <div><dt>{locale === 'en' ? 'Best streak' : 'Melhor sequência'}</dt><dd><strong>{longestCorrectStreak(answers)}</strong></dd></div>}
    </dl>}
    <nav className="results-next" aria-label="O que queres fazer a seguir?">
      {allowReview && mistakes > 0 && onRetry && <button type="button" className="result-action result-action-primary" onClick={onRetry}><Icon name="reset" size={17}/><strong>Praticar os erros</strong></button>}
      <button type="button" className="result-action" onClick={onReplay}><Icon name="play" size={17}/><strong>Jogar de novo</strong></button>
      <button type="button" className="result-action" onClick={onExit}><Icon name="back" size={17}/><strong>Voltar ao menu</strong></button>
    </nav>
    {allowReview && map && <section className="result-review" aria-label="Rever o mapa"><div className="result-review-heading"><h2>O teu mapa</h2><p>{mapNote}</p></div><div className="result-review-map">{map}</div></section>}
    {allowReview && children}
  </div></main>;
}
