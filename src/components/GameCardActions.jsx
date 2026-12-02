import { useLocale } from '../i18n/LocaleContext.jsx';
import { Icon } from './Icon.jsx';

/** Reserve the same three rows in every card, including games without a saved run. */
export default function GameCardActions({ saved, legacy, scopeLabel, disabled = false, onResume, onResumeLegacy, onStart }) {
  const { locale } = useLocale(), en = locale === 'en';
  const run = saved || legacy;
  return <div className="card-actions">
    <div className="card-run-status">{run && <><Icon name="save" size={14} /><span>{!saved && legacy ? en ? 'OLD SAVE · ' : 'PARTIDA ANTIGA · ' : ''}{run.answers.length}/{run.queue.length} {en ? 'SAVED' : 'GUARDADOS'}{scopeLabel ? ` · ${scopeLabel}` : ''}</span></>}</div>
    <button type="button" className="start-button" disabled={disabled} onClick={saved ? onResume : legacy ? onResumeLegacy : onStart}>{run ? en ? 'RESUME GAME' : 'RETOMAR PARTIDA' : en ? 'PLAY' : 'JOGAR'}<Icon name={run ? 'play' : 'arrow'} size={16} /></button>
    <div className="card-secondary-actions">{run && <button type="button" className="new-run-button" disabled={disabled} onClick={onStart}>{en ? 'START NEW GAME' : 'COMEÇAR NOVO JOGO'}<Icon name="arrow" size={15} /></button>}{saved && legacy && <details className="card-legacy-save"><summary>{en ? 'Older save' : 'Partida antiga'}</summary><div><span>{legacy.answers.length}/{legacy.queue.length} · {en ? 'with territories' : 'com territórios'}</span><button type="button" className="new-run-button" onClick={onResumeLegacy}>{en ? 'RESUME OLD GAME' : 'RETOMAR PARTIDA ANTIGA'}<Icon name="play" size={14} /></button></div></details>}</div>
  </div>;
}
