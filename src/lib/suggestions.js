import { capitalName, countryName } from '../i18n/locale.js';
import { normalizeAnswer } from './game.js';

/** Prefix completion only: never inspect the target or prioritize its answer. */
export function getNameSuggestions(pool, mode, query, limit = 6, locale = 'pt') {
  const prefix = normalizeAnswer(query.trim());
  if (!prefix || ![2, 4].includes(mode)) return [];
  const found = new Map();
  for (const country of pool) {
    const name = mode === 4 ? capitalName(country, locale) : countryName(country, locale);
    if (!name) continue;
    const normalized = normalizeAnswer(name);
    if (!normalized.startsWith(prefix)) continue;
    const key = mode === 4 ? normalized : country.id;
    const previous = found.get(key);
    if (!previous || name.localeCompare(previous.label, locale) < 0) {
      found.set(key, { key, value: name, label: name });
    }
  }
  return [...found.values()].sort((a, b) => a.label.localeCompare(b.label, locale, { sensitivity: 'base' }))
    .slice(0, limit);
}

export function getSubdivisionSuggestions(subdivisions, query, locale = 'pt', limit = 6) {
  const prefix = normalizeAnswer(query);
  if (!prefix) return [];
  return subdivisions
    .filter(({ label }) => normalizeAnswer(label).startsWith(prefix))
    .sort((a, b) => a.label.localeCompare(b.label, locale, { sensitivity: 'base' }))
    .slice(0, limit)
    .map(({ id, label }) => ({ key: id, label, value: label }));
}

export function nextSuggestionIndex(index, key, count) {
  if (!count) return -1;
  if (key === 'ArrowDown') return (index + 1) % count;
  if (key === 'ArrowUp') return index <= 0 ? count - 1 : index - 1;
  return index;
}
