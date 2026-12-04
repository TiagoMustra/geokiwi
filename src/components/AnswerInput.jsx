import { useMemo } from 'react';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { getNameSuggestions } from '../lib/suggestions.js';
import SuggestionInput from './SuggestionInput.jsx';

export default function AnswerInput({ value, onChange, onSelect, inputRef, pool, mode, enabled, disabled }) {
  const { locale } = useLocale();
  const items = useMemo(() => enabled ? getNameSuggestions(pool, mode, value, 6, locale) : [],
    [pool, mode, value, enabled, locale]);

  return <SuggestionInput id="answer-input" inputRef={inputRef} value={value} onChange={onChange} onSelect={onSelect}
    items={items} enabled={enabled} disabled={disabled}
    placeholder={mode === 2 ? 'Nome do país…' : 'Nome da capital…'}
    listLabel={mode === 2 ? 'Sugestões de países' : 'Sugestões de capitais'} />;
}
