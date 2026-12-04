import assert from 'node:assert/strict';
import test from 'node:test';
import { dailyQuestionText } from '../src/daily/question-text.js';

const draft = (answer_kind, definitions, type = 'intersection') => ({
  answer_kind, type, criteria: definitions.map(definition => ({ definition })),
});
const population = { type: 'attribute_number', attribute: 'population', min: 1_000_000, min_inclusive: false };
const north = { type: 'attribute_boolean', attribute: 'geography', key: 'north', value: true };

test('the Daily renders compact, direct bilingual criteria', () => {
  const question = draft('country', [population, north]);
  assert.equal(dailyQuestionText(question, 'pt'), 'País com mais de 1M de habitantes e território no Hemisfério Norte');
  assert.equal(dailyQuestionText(question, 'en'), 'Country with over 1M people and territory in the Northern Hemisphere');
  assert.equal(dailyQuestionText(draft('city', [{ ...population, scope: { region: 'africa' } }]), 'pt'),
    'Cidade em África com mais de 1M de habitantes');
  assert.equal(dailyQuestionText(draft('city', [{ ...population, scope: { region: 'africa', capital_only: true } }]), 'pt'),
    'Capital em África com mais de 1M de habitantes');
});

test('historic cards keep their frozen meaning and flag percentages never render as population', () => {
  const red = { type: 'attribute_number', attribute: 'flag_colors', key: 'red', min: 0.001 };
  assert.equal(dailyQuestionText(draft('country', [red, north], 'exclusion'), 'pt'),
    'País com vermelho na bandeira e sem território no Hemisfério Norte');
  assert.equal(dailyQuestionText(draft('country', [red]), 'en'), 'Country with red on its flag');
});

test('a country context uses the translated catalogue name', () => {
  const question = { answer_kind: 'city', type: 'region', criteria: [{
    definition: { type: 'attribute_contains', attribute: 'country_ids', value: '724', scope: { country_id: '724' } },
    country_label: { pt: 'Espanha', en: 'Spain' },
  }] };
  assert.equal(dailyQuestionText(question, 'pt'), 'Cidade em Espanha');
  assert.equal(dailyQuestionText(question, 'en'), 'City in Spain');
});
