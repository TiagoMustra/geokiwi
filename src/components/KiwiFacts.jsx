import { useState } from 'react';
import { kiwiFacts } from '../data/kiwi-facts.js';
import { Icon, KiwiMark } from './Icon.jsx';
import '../facts.css';

const COPY = {
  pt: { label: 'Curiosidade sobre kiwi-fruta', next: 'Próxima curiosidade', source: 'Fonte' },
  en: { label: 'Kiwifruit fact', next: 'Next fact', source: 'Source' },
};

export default function KiwiFacts({ locale = 'pt' }) {
  const language = locale === 'en' ? 'en' : 'pt';
  const copy = COPY[language];
  const [index, setIndex] = useState(() => Math.floor(Math.random() * kiwiFacts.length));
  const fact = kiwiFacts[index];

  return <aside className="kiwi-facts" aria-label={copy.label}>
    <KiwiMark size={22} />
    <p aria-live="polite" aria-atomic="true">{fact[language]}</p>
    <a href={fact.source.url} target="_blank" rel="noopener noreferrer"
      title={fact.source.title} aria-label={`${copy.source}: ${fact.source.title}`}>
      {copy.source} <Icon name="northeast" size={10} />
    </a>
    <button type="button" onClick={() => setIndex(current => (current + 1) % kiwiFacts.length)}
      aria-label={copy.next} title={copy.next}><Icon name="arrow" size={14} /></button>
  </aside>;
}
