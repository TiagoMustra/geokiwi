import { mkdir, writeFile } from 'node:fs/promises';
import { loadInputs, root } from './io.mjs';
import { effectiveMatch } from './catalog.mjs';
import { allowedShape, compatible } from './question-rules.mjs';

const { catalogue, filters, themes, matches, allowedFilterIds, editorial } = await loadInputs();
const allowed = new Set(allowedFilterIds);
const matchIds = new Map(filters.map(f => [f.id, { known: 0, yes: new Set() }]));
const minimum = f => themes[f.theme_id]?.min_answers ?? 15;
for (const row of matches) {
  const info = matchIds.get(row.filter_id);
  info.known++;
  if (effectiveMatch(row)) info.yes.add(row.entity_id);
}
const summaries = filters.map(f => {
  const { known, yes } = matchIds.get(f.id);
  return {
    id: f.id, kind: f.answer_kind, theme: f.theme_id, valid: yes.size, known,
    minimum: minimum(f), eligible: allowed.has(f.id), enabled: f.enabled,
    can_stand_alone: allowedShape(f), passes: yes.size >= minimum(f),
  };
});
const pairs = [];
const eligible = filters.filter(f => allowed.has(f.id));
for (const [index, a] of eligible.entries()) {
  for (const b of eligible.slice(index + 1)) {
    if (!compatible(a, b) || !allowedShape(a, b)) continue;
    const left = matchIds.get(a.id).yes, right = matchIds.get(b.id).yes;
    const valid = [...left].filter(id => right.has(id)).length;
    const min = Math.max(minimum(a), minimum(b));
    const redundant = valid === left.size || valid === right.size;
    pairs.push({
      a: a.id, b: b.id, kind: a.answer_kind,
      type: [a, b].some(f => f.definition.type === 'continent') ? 'region' : 'intersection',
      valid, minimum: min, redundant, passes: valid >= min && !redundant,
    });
  }
}
const report = {
  policy: editorial.version,
  eligible_filters: allowed.size,
  excluded_or_pending_filters: filters.length - allowed.size,
  playable_standalone: summaries.filter(row => row.eligible && row.can_stand_alone && row.passes).length,
  eligible_by_kind: Object.fromEntries(['country', 'city', 'territory'].map(kind => [
    kind, summaries.filter(row => row.kind === kind && row.eligible && row.passes).length,
  ])),
  combinations: { total: pairs.length, passes: pairs.filter(pair => pair.passes).length },
  filters: summaries,
  data_pending: [...editorial.pending_filter_ids, ...editorial.pending_legacy_languages],
  discrepancies: catalogue.conflicts,
  unresolved_borders: catalogue.unresolved,
};
const dir = new URL('.tools/daily-challenges/', root);
await mkdir(dir, { recursive: true, mode: 0o700 });
await writeFile(new URL('editorial-coverage.json', dir), JSON.stringify(report, null, 2) + '\n');
const columns = ['a', 'b', 'kind', 'type', 'valid', 'minimum', 'redundant', 'passes'];
await writeFile(new URL('editorial-combinations.csv', dir),
  [columns.join(','), ...pairs.map(pair => columns.map(key => pair[key]).join(','))].join('\n') + '\n');
console.log(JSON.stringify({
  ...report, filters: undefined, data_pending: undefined, discrepancies: undefined, unresolved_borders: undefined,
  directory: dir.pathname,
}, null, 2));
