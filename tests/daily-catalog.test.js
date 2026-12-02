import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildEntities, evaluate, effectiveMatch, buildMatches, validateFilters } from '../scripts/daily/catalog.mjs';
import { loadInputs } from '../scripts/daily/io.mjs';

const inputs = await loadInputs({phase:'1'});
const countries = JSON.parse(await readFile(new URL('../src/data/countries.json', import.meta.url)));
const entity = id => inputs.catalogue.entities.find(e => e.id === id);
const filter = definition => ({ answer_kind: 'country', definition });

test('daily snapshots map exactly 197 countries and 35 territories without changing identities or aliases', () => {
  assert.equal(inputs.catalogue.entities.length,232);
  assert.equal(inputs.catalogue.entities.filter(e => e.kind==='country').length,197);
  for (const original of countries) {
    const row=entity(original.id);
    assert.equal(row.legacy_id,original.id);
    assert.deepEqual(row.aliases.all,original.aliases);
    assert.equal(row.fame,null);
    assert.equal(row.model_version,null);
  }
  assert.deepEqual(entity('383').codes,{local_iso2:'xk',local_iso3:'UNK',source_cca2:'XK',source_cca3:'UNK'});
});

test('daily imports keep source borders including territories and unresolved neighbours', () => {
  assert.deepEqual([...new Set(inputs.catalogue.unresolved.map(r=>r.neighbour_code))].sort(),['GIB','GUF','MAC']);
  for(const row of inputs.catalogue.entities) {
    const b=row.attributes.borders;
    assert.equal(b.country_neighbor_count,b.value.filter(n=>n.country_of_catalog).length);
    for(const id of b.country_neighbor_ids)assert.equal(entity(id).kind,'country');
  }
  assert.ok(entity('076').attributes.borders.value.some(n=>n.code==='GUF'&&n.entity_id===null));
});

test('daily imports preserve false and known empty borders, but never fill missing inputs', () => {
  assert.deepEqual(entity('392').attributes.borders.value,[]);
  assert.equal(entity('392').attributes.borders.country_neighbor_count,0);
  assert.equal(entity('620').attributes.landlocked.value,false);
  assert.equal(entity('583').attributes.currencies.value,null);
  assert.equal(evaluate({...entity('620'),attributes:{...entity('620').attributes,landlocked:{value:null}}},filter({type:'landlocked',value:false})),null);
  assert.equal(evaluate({...entity('620'),attributes:{...entity('620').attributes,borders:{value:null}}},filter({type:'border_count',min:0,max:0})),null);
});

test('daily languages remain unchanged and pending review; no language filters are enabled', () => {
  for(const e of inputs.catalogue.entities)assert.equal(e.attributes.languages.status,'pending_review');
  assert.ok(entity('040').attributes.languages.value.bar);
  assert.ok(inputs.filters.every(f=>f.enabled===false&&!f.definition.type.includes('language')));
  assert.equal(inputs.manifest.driving.curated,false);
});

test('daily name filters fix the reference language and normalize accents/separators', () => {
  const e={...entity('620'),names:{pt:'São Tomé e Príncipe',en:'São Tomé and Príncipe'}};
  assert.equal(evaluate(e,filter({type:'name_starts_with',language:'pt',value:'s'})),true);
  assert.equal(evaluate(e,filter({type:'name_length',language:'pt',value:16})),true);
  assert.equal(evaluate(e,filter({type:'name_ends_with',language:'en',value:'e'})),true);
  assert.equal(evaluate(e,filter({type:'name_contains',language:'pt',value:'é'})),true);
  assert.equal(evaluate(e,filter({type:'name_multiple_words',language:'pt'})),true);
  assert.equal(evaluate({...e,kind:'territory'},filter({type:'name_multiple_words',language:'pt'})),null);
});

test('daily numeric thresholds support inclusive and exclusive bounds', () => {
  const e={...entity('620'),attributes:{area_km2:{value:1000}}};
  assert.equal(evaluate(e,filter({type:'area_km2',max:1000,max_inclusive:false})),false);
  assert.equal(evaluate(e,filter({type:'area_km2',min:1000})),true);
  assert.equal(evaluate(entity('620'),filter({type:'border_count',min:1,max:1})),true);
});

test('daily overrides affect effective validity without editing regenerated matches', () => {
  assert.equal(effectiveMatch({matches:false,override:{value:true,reason:'review'}}),true);
  assert.equal(effectiveMatch({matches:true,override:{value:false,reason:'review'}}),false);
  assert.equal(effectiveMatch({matches:false}),false);
  assert.ok(buildMatches(inputs.catalogue.entities,inputs.filters,inputs.manifest.mledoze.retrieved_at).every(r=>!Object.hasOwn(r,'override')));
});

test('daily YAML validation rejects unsupported, active and malformed filters', () => {
  const document={schema_version:1,themes:{a:{min_answers:1}},filters:[{id:'test-a',theme_id:'a',family:'name',answer_kind:'country',enabled:false,definition:{type:'name_length',language:'en',value:4}}]};
  assert.equal(validateFilters(document).length,1);
  assert.throws(()=>validateFilters({...document,filters:[{...document.filters[0],enabled:true}]}));
  assert.throws(()=>validateFilters({...document,filters:[{...document.filters[0],definition:{type:'sql',value:'select 1'}}]}));
  assert.throws(()=>validateFilters({...document,filters:[document.filters[0],document.filters[0]]}));
});
