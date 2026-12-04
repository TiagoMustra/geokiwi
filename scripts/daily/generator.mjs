import { digest, effectiveMatch, matchesKind } from './catalog.mjs';
import { usableAssociation } from './association.mjs';
import { compatible, allowedShape, hasContext } from './question-rules.mjs';
import { canonical } from './io.mjs';

export const scoringDefaults = {
  alpha: 1.75,
  K: 12,
  method: 'tiers',
  tiers: [
    { max_p: 0.001, points: 100 },
    { max_p: 0.005, points: 85 },
    { max_p: 0.02, points: 60 },
    { max_p: 0.05, points: 30 },
    { max_p: 1, points: 10 },
  ],
  log_scale: 20,
  max_points: 100,
};
export const lookbackDays = 14;

export function shiftDay(day, offset) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw Error('Expected a YYYY-MM-DD date');
  const date = new Date(day + 'T00:00:00Z');
  if (!Number.isFinite(+date) || date.toISOString().slice(0, 10) !== day) throw Error('Invalid calendar date: ' + day);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function scoringConfig(options = {}) {
  const config = { ...scoringDefaults, ...options };
  const { alpha, K, method, log_scale, max_points, tiers } = config;
  if (!Number.isFinite(alpha) || alpha < 1.5 || alpha > 2 || !Number.isInteger(K) || K < 10 || K > 15 ||
      !Number.isFinite(log_scale) || log_scale <= 0 || !Number.isInteger(max_points) || max_points < 1 || max_points > 1000 ||
      !['log', 'tiers'].includes(method)) throw Error('Invalid daily scoring configuration');
  if (method === 'tiers' && (!Array.isArray(tiers) || !tiers.length || tiers.at(-1)?.max_p !== 1 ||
      tiers.some((tier, i) => !(tier?.max_p > (tiers[i - 1]?.max_p ?? -1) && tier.max_p <= 1) ||
        !Number.isSafeInteger(tier.points) || tier.points < 0 || tier.points > max_points ||
        (i && tier.points > tiers[i - 1].points)))) throw Error('Invalid daily scoring tiers');
  return { alpha, K, method, log_scale, max_points, ...(method === 'tiers' ? { tiers } : {}) };
}

export function pointsFor(p, config) {
  if (!Number.isFinite(p) || p < 0 || p > 1) throw Error('Invalid estimated probability');
  if (config.method === 'tiers') return config.tiers.find(tier => p <= tier.max_p).points;
  return p === 0 ? config.max_points : Math.max(0, Math.min(config.max_points, Math.round(-Math.log(p) * config.log_scale)));
}

function publicFilter(filter, labels, entityById) {
  const criteria = { id: filter.id, definition: filter.definition };
  const valueLabel = entityById.get(filter.definition.type === 'border_neighbor' ? filter.definition.value : null)?.names || labels?.[filter.definition.value];
  const scopeCountry = entityById.get(filter.definition.scope?.country_id)?.names;
  if (valueLabel) criteria.value_label = valueLabel;
  if (scopeCountry) criteria.country_label = scopeCountry;
  return criteria;
}

function frozenAliases(entity, kind, entityById) {
  const aliases = [...(entity.aliases?.all || []), ...Object.values(entity.names)];
  if (kind === 'city') {
    for (const id of entity.attributes.country_ids?.value || []) {
      const country = entityById.get(id);
      for (const language of ['pt', 'en']) {
        if (entity.names[language] && country?.names[language]) aliases.push(entity.names[language] + ', ' + country.names[language]);
      }
    }
  }
  return [...new Set(aliases.filter(alias => typeof alias === 'string' && alias.trim()))].sort();
}

export function buildCandidates({ entities, filters, matches, themes, labels, allowedFilterIds }, options = {}) {
  const config = scoringConfig(options);
  const allowed = allowedFilterIds && new Set(allowedFilterIds);
  const active = filters.filter(filter => filter.enabled === true && (!allowed || allowed.has(filter.id))).sort((a, b) => a.id.localeCompare(b.id));
  const entityById = new Map(entities.map(entity => [entity.id, entity]));
  const entityGroups = new Map([...new Set(active.map(filter => filter.answer_kind))].map(kind => [
    kind, entities.filter(entity => matchesKind(entity, kind)),
  ]));
  const activeDefinitions = new Map(active.map(filter => [filter.id, canonical(filter.definition)]));
  const byFilter = new Map(active.map(filter => [filter.id, new Map()]));
  for (const match of matches) {
    if (!activeDefinitions.has(match.filter_id)) continue;
    if (match.evidence?.definition && canonical(match.evidence.definition) !== activeDefinitions.get(match.filter_id)) {
      throw Error('Stale matches for active filter ' + match.filter_id);
    }
    const map = byFilter.get(match.filter_id);
    if (map.has(match.entity_id)) throw Error('Duplicate match: ' + match.filter_id + '/' + match.entity_id);
    map.set(match.entity_id, match);
  }
  const candidates = [];
  const excluded = { below_minimum: 0, association_or_fame: 0, redundant: 0, zero_weight: 0 };
  function add(type, a, b) {
    const aRows = byFilter.get(a.id);
    const bRows = b ? byFilter.get(b.id) : null;
    const affected = b ? [a, b] : [a];
    const minimum = Math.max(...affected.map(filter => {
      const value = themes[filter.theme_id]?.min_answers ?? 15;
      if (!Number.isInteger(value) || value < 1) throw Error('Missing minimum for ' + filter.theme_id);
      return value;
    }));
    const valid = [];
    for (const entity of entityGroups.get(a.answer_kind)) collect(entity);
    function collect(entity) {
      const first = aRows.get(entity.id);
      if (!first || effectiveMatch(first) !== true) return;
      valid.push({ entity, first, second: bRows?.get(entity.id) });
    }
    const answers = valid.filter(({ second }) => !b || (second && effectiveMatch(second) === true));
    if (answers.length < minimum) {
      excluded.below_minimum++;
      return;
    }
    if (b && (answers.length === valid.length ||
        answers.length === entityGroups.get(a.answer_kind).filter(entity => {
          const row = bRows.get(entity.id);
          return row && effectiveMatch(row) === true;
        }).length)) {
      excluded.redundant++;
      return;
    }
    if (answers.some(({ entity, first, second }) =>
      !Number.isFinite(entity.fame) || entity.fame <= 0 || entity.fame > 1 ||
      !usableAssociation(first) || (b && !usableAssociation(second)))) {
      excluded.association_or_fame++;
      return;
    }
    const weighted = answers.map(({ entity, first, second }) => {
      const association = b
        ? Math.sqrt(Number(first.association) * Number(second.association))
        : Number(first.association);
      return { entity, association, weight: (entity.fame * association) ** config.alpha };
    }).sort((x, y) => x.entity.id.localeCompare(y.entity.id));
    const total = weighted.reduce((sum, row) => sum + row.weight, 0);
    if (!Number.isFinite(total) || total <= 0) {
      excluded.zero_weight++;
      return;
    }
    const id = [type, a.id, b?.id].filter(Boolean).join(':');
    candidates.push({
      id, type, answer_kind: a.answer_kind, minimum,
      accessibility: Math.max(...weighted.map(row => row.entity.fame * row.association)),
      filter_ids: affected.map(filter => filter.id),
      theme_ids: [...new Set(affected.map(filter => filter.theme_id))],
      criteria: affected.map(filter => publicFilter(filter, labels, entityById)),
      answers: weighted.map(({ entity, association, weight }) => ({
        entity_id: entity.id, names: entity.names,
        aliases: frozenAliases(entity, a.answer_kind, entityById),
        coordinates: entity.attributes.coordinates?.value ?? null,
        fame: entity.fame, association, p_est: weight / total,
      })),
    });
  }
  for (const [index, a] of active.entries()) {
    if (allowedShape(a)) add(hasContext(a) && a.definition.type !== 'continent' ? 'region' : 'simple', a);
    for (const b of active.slice(index + 1)) {
      if (!compatible(a, b) || !allowedShape(a, b)) continue;
      const regional = [a, b].some(filter => filter.definition.type === 'continent');
      add(regional ? 'region' : 'intersection', a, b);
    }
  }
  // Rank within each kind so e.g. country fame does not make city rounds systematically harder.
  for (const group of Map.groupBy(candidates, candidate => candidate.answer_kind).values()) {
    group.sort((a, b) => a.accessibility - b.accessibility || a.id.localeCompare(b.id));
    group.forEach((candidate, index) => {
      const percentile = (index + 0.5) / group.length;
      candidate.difficulty = percentile <= 0.25 ? 'hard' : percentile >= 0.75 ? 'easy' : 'medium';
    });
  }
  return { config, candidates, diagnostics: { enabled_filters: active.length, ...excluded } };
}

function selectQuestions(candidates, seed, day, recent, lastTypeUse) {
  const order = candidates.map(candidate => {
    const cost = candidate.filter_ids.filter(id => recent.has(id)).length;
    const last = Math.max(...candidate.filter_ids.map(id => recent.get(id) ?? -1));
    const signature = digest(canonical([seed, day, candidate.id]));
    return { candidate, cost, last, signature };
  }).sort((a, b) => a.cost - b.cost || a.last - b.last ||
    (lastTypeUse.get(a.candidate.type) ?? -1) - (lastTypeUse.get(b.candidate.type) ?? -1) ||
    a.signature.localeCompare(b.signature));

  // Place the first two non-country questions before filling the other slots.
  // Search by repeat budget so a previous filter is only used when necessary.
  const nonCountries = order.filter(entry => entry.candidate.answer_kind !== 'country');
  const themes = new Set(), chosen = [];
  const slots = { easy: 1, medium: 3, hard: 1 };
  if (Object.keys(slots).some(level => order.filter(entry => entry.candidate.difficulty === level).length < slots[level])) return null;
  const find = (start, budget, remaining) => {
    if (chosen.length === 5) return true;
    const pool = chosen.length < 2 ? nonCountries : order;
    for (let i = start; i < pool.length; i++) {
      const { candidate, cost } = pool[i];
      if (cost > budget) break;
      if (!slots[candidate.difficulty] || candidate.theme_ids.some(theme => themes.has(theme))) continue;
      if (candidate.answer_kind === 'country' && remaining === 0) continue;
      chosen.push(candidate);
      slots[candidate.difficulty]--;
      for (const theme of candidate.theme_ids) themes.add(theme);
      const next = chosen.length === 2 ? 0 : i + 1;
      if (find(next, budget - cost, remaining - Number(candidate.answer_kind === 'country'))) return true;
      chosen.pop();
      slots[candidate.difficulty]++;
      for (const theme of candidate.theme_ids) themes.delete(theme);
    }
    return false;
  };
  if (nonCountries.length < 2 || new Set(order.flatMap(({ candidate }) => candidate.theme_ids)).size < 5) return null;
  for (let budget = 0; budget <= 10; budget++) if (find(0, budget, 3)) return chosen;
  return null;
}

export function generateDays(input, { from, to = from, seed, scoring, history = [], replaceFuture = false, today = new Date().toISOString().slice(0, 10) }) {
  const start = shiftDay(from, 0), end = shiftDay(to, 0);
  if (start > end || shiftDay(start, 365) < end) throw Error('Expected an interval of 1–366 inclusive days');
  if (typeof seed !== 'string' || !seed.trim()) throw Error('A reproducible seed is required');
  if (replaceFuture && start <= shiftDay(today, 0)) throw Error('Replacement is only allowed for future UTC dates');
  const { config, candidates, diagnostics } = buildCandidates(input, scoring);
  const published = new Map(history.filter(row => !replaceFuture || row.challenge_date < start || row.challenge_date > end)
    .map(row => [row.challenge_date, row.questions]));
  const sourceVersions = {
    generator: 'v3',
    seed_sha256: digest(seed),
    snapshot_sha256: digest(canonical({
      entities: [...input.entities].sort((a, b) => a.id.localeCompare(b.id)),
      filters: [...input.filters].sort((a, b) => a.id.localeCompare(b.id)),
      matches: [...input.matches].sort((a, b) => a.filter_id.localeCompare(b.filter_id) || a.entity_id.localeCompare(b.entity_id)),
      themes: input.themes, labels: input.labels, allowed_filter_ids: input.allowedFilterIds ?? null,
    })),
    fame_models: [...new Set(input.entities.map(e => e.model_version).filter(Boolean))].sort(),
    ...(input.fixture === true ? { fixture: true } : {}),
  };
  const entries = [];
  const types = {}, kinds = {}, difficulties = {}, used = new Set();
  let repeated = 0;
  const lastTypeUse = new Map();
  for (let day = start, index = 0; day <= end; day = shiftDay(day, 1), index++) {
    if (published.has(day)) throw Error('Challenge already published for ' + day);
    const recent = new Map();
    for (let ago = lookbackDays; ago > 0; ago--) {
      for (const question of published.get(shiftDay(day, -ago)) || []) {
        for (const id of question.filter_ids) recent.set(id, index - ago);
        lastTypeUse.set(question.type, index - ago);
      }
    }
    const chosen = selectQuestions(candidates, seed, day, recent, lastTypeUse);
    if (!chosen) throw Error('Cannot build five eligible questions for ' + day + ': ' +
      JSON.stringify({ ...diagnostics, candidates: candidates.length,
        non_country_candidates: candidates.filter(c => c.answer_kind !== 'country').length }));
    const repeats = chosen.flatMap(c => c.filter_ids).filter(id => recent.has(id));
    repeated += repeats.length;
    chosen.sort((a, b) => digest(canonical([seed, day, 'position', a.id]))
      .localeCompare(digest(canonical([seed, day, 'position', b.id]))));
    const questions = chosen.map(({ answers, accessibility, ...question }) => question);
    const challenge = { challenge_date: day, questions, scoring_config: config, source_versions: sourceVersions };
    const secrets = { challenge_date: day, answers: Object.fromEntries(chosen.map(c => [c.id, c.answers])) };
    entries.push({ challenge, secrets, repeated_filter_ids: repeats });
    published.set(day, questions);
    for (const c of chosen) {
      types[c.type] = (types[c.type] || 0) + 1;
      difficulties[c.difficulty] = (difficulties[c.difficulty] || 0) + 1;
      kinds[c.answer_kind] = (kinds[c.answer_kind] || 0) + 1;
      c.filter_ids.forEach(id => used.add(id));
    }
  }
  return { entries, stats: { ...diagnostics, days: entries.length, questions: entries.length * 5,
    candidates: candidates.length, distinct_filters: used.size, repeated_filter_uses: repeated, types, kinds, difficulties } };
}
