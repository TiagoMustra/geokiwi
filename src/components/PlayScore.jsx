import { useLocale } from '../i18n/LocaleContext.jsx';
import { Icon } from './Icon.jsx';

export default function PlayScore({ score, streak }) {
  const { locale } = useLocale();
  const english = locale === 'en';
  const description = english ? `${streak} correct in a row` : `${streak} ${streak === 1 ? 'acerto seguido' : 'acertos seguidos'}`;

  return <div className="play-score">
    <span>{english ? 'POINTS' : 'PONTOS'}</span>
    <div className="play-score-value">
      <strong>{score}</strong>
      <small className="play-streak" title={description}>
        <Icon name="check" size={10} />
        <span aria-hidden="true">{streak}</span>
        <span className="sr-only">{description}</span>
      </small>
    </div>
  </div>;
}
