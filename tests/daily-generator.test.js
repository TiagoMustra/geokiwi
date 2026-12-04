import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCandidates, generateDays, pointsFor, scoringConfig, shiftDay } from '../scripts/daily/generator.mjs';

const country = index => ({
  id: 'country-' + index, kind: 'country', names: { en: 'Country ' + index }, aliases: { all: ['Alias ' + index] },
  fame: 0.5 + index / 10, attributes: {}, model_version: 'test',
});
const city = index => ({ ...country(index), id: 'city-' + index, kind: 'city', names: { en: 'City ' + index } });
const filter = (id, kind = 'country', theme = id, definition = { type: 'landlocked', value: true }) =>
  ({ id, enabled: true, answer_kind: kind, theme_id: theme, family: id, definition });
const match = (entity, criterion, matches, association = 0.5, method = 'objective') => ({
  entity_id: entity.id, filter_id: criterion.id, matches,
  association: matches ? association : null, association_method: matches ? method : null,
});
const themes = filters => Object.fromEntries(filters.map(f => [f.theme_id, { min_answers: 1 }]));

test('enabled filters require complete approved scores and respect validity overrides', () => {
  const entities = [country(1), country(2)];
  const a = filter('a'), b = { ...filter('b'), enabled: false };
  const input = { entities, filters: [a, b], themes: themes([a, b]),
    matches: [match(entities[0], a, true), match(entities[1], a, true, 0.8, 'llm_draft'), match(entities[0], b, true)] };
  assert.equal(buildCandidates(input).candidates.length, 0);
  input.matches[1].override = { value: false };
  const [candidate] = buildCandidates(input).candidates;
  assert.equal(candidate.id, 'simple:a');
  assert.deepEqual(candidate.answers.map(r => r.entity_id), [entities[0].id]);
});

test('intersections require different families and only use known shared matches', () => {
  const entities = [country(1), country(2), country(3), country(4)];
  const a = filter('a'), b = filter('b');
  const input = { entities, filters: [a, b], themes: themes([a,b]), matches: [
    ...entities.slice(0, 3).map(e => match(e, a, true, 0.25)),
    match(entities[0], b, true, 0.81), match(entities[1], b, false), match(entities[3], b, true),
  ] };
  const result = buildCandidates(input);
  assert.ok(!result.candidates.some(c => c.type === 'exclusion'));
  const intersection = result.candidates.find(c => c.id === 'intersection:a:b');
  assert.deepEqual(intersection.answers.map(x => x.entity_id), [entities[0].id]);
  assert.equal(intersection.answers[0].association, 0.45);
  assert.equal(intersection.answers[0].p_est, 1);
  b.family = a.family;
  assert.ok(!buildCandidates(input).candidates.some(c => c.type === 'intersection'));
  input.allowedFilterIds = ['b'];
  assert.deepEqual(buildCandidates(input).candidates.map(c => c.id), ['simple:b']);
});

test('territories require both administrator and geography and cities require a context', () => {
  const territory = { ...country(1), kind: 'territory' };
  const admin = filter('admin','territory','admin',{ type: 'attribute_contains', attribute: 'administrator_iso3', value: 'GBR' });
  const region = filter('region','territory','region',{ type: 'continent', value: 'europa' });
  const first = filter('city-pop','city','pop',{ type: 'attribute_number', attribute: 'population', min: 100 });
  const otherTerritories = [country(2), country(3)].map(e => ({ ...e, kind: 'territory' }));
  const matches = [match(territory,admin,true),match(territory,region,true),
    match(otherTerritories[0],admin,true),match(otherTerritories[1],region,true),match(city(4),first,true)];
  const candidates = buildCandidates({ entities:[territory,...otherTerritories,city(4)], filters:[admin,region,first], themes:themes([admin,region,first]), matches }).candidates;
  assert.deepEqual(candidates.map(c => c.id), ['region:admin:region']);
});

test('same seed and snapshot yield five distinct themes per day and avoid repeats when feasible', () => {
  const entities = [country(1), city(2)];
  const filters = Array.from({ length: 16 }, (_, index) => filter('f' + index, index < 8 ? 'country' : 'city', 'f' + index,
    { type: 'landlocked', value: true, ...(index >= 8 ? { scope: { region: 'europa' } } : {}) }));
  const input = { entities, filters, themes: themes(filters), matches: filters.map(f => match(
    entities.find(e => e.kind === f.answer_kind), f, true,
  )) };
  const options = { from: '2026-11-19', to: '2026-11-20', seed: 'stable' };
  const result = generateDays(input, options);
  assert.deepEqual(result, generateDays({ ...input, filters: [...filters].reverse() }, options));
  assert.equal(result.stats.repeated_filter_uses, 0);
  for (const { challenge, secrets } of result.entries) {
    assert.equal(challenge.questions.length, 5);
    assert.ok(challenge.questions.filter(q => q.answer_kind === 'country').length <= 3);
    assert.deepEqual(challenge.questions.map(q => q.difficulty).sort(), ['easy', 'hard', 'medium', 'medium', 'medium']);
    const names = challenge.questions.flatMap(q => q.theme_ids);
    assert.equal(new Set(names).size, names.length);
    assert.equal(JSON.stringify(challenge).includes('p_est'), false);
    assert.equal(Object.keys(secrets.answers).length, 5);
  }
  assert.throws(() => generateDays(input, { ...options, history: [result.entries[0].challenge] }), /already published/);
  const history = [result.entries[0].challenge];
  assert.throws(() => generateDays(input, { ...options, history, replaceFuture: true, today: options.from }), /future UTC/);
  assert.deepEqual(generateDays(input, { ...options, history, replaceFuture: true, today: '2026-11-18' }), result);
  assert.throws(() => generateDays({ ...input, filters: filters.slice(0, 6) }, options), /Cannot build five/);
});

test('scoring is monotone and validates tier configuration and dates', () => {
  const log = scoringConfig({ method: 'log' });
  const standard = scoringConfig();
  assert.deepEqual([0.08, 0.05, 0.02, 0.005, 0.001].map(p => pointsFor(p, standard)), [10, 30, 60, 85, 100]);
  assert.equal(pointsFor(1, log), 0);
  assert.equal(pointsFor(0, log), log.max_points);
  assert.ok(pointsFor(0.02, log) > pointsFor(0.2, log));
  const tiers = scoringConfig({ method: 'tiers', tiers: [{ max_p: 0.05, points: 100 }, { max_p: 1, points: 10 }] });
  assert.equal(pointsFor(0.05, tiers), 100);
  assert.equal(pointsFor(0.06, tiers), 10);
  assert.throws(() => scoringConfig({ method: 'tiers', tiers: [] }), /tiers/);
  assert.throws(() => shiftDay('2026-02-30', 0), /Invalid calendar/);
  assert.equal(shiftDay('2026-12-31', 1), '2027-01-01');
});
