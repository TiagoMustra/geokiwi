import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadInputs } from '../scripts/daily/io.mjs';
import { geometryFacts } from '../scripts/daily/geography.mjs';
import { evaluate,makeReport } from '../scripts/daily/catalog.mjs';
import { robustMonthlyMean,fameValue,normalizeFame } from '../scripts/daily/fame.mjs';
import { validateAssociationResponse,validateReviewedOverrides,usableAssociation,associationPrompt } from '../scripts/daily/association.mjs';
import { flagMeasurements,areaAssociation } from '../scripts/daily/flags.mjs';
const inputs=await loadInputs();
const entity=id=>inputs.catalogue.entities.find(e=>e.id===id);
const filter=id=>inputs.filters.find(f=>f.id===id);

test('enrichment keeps existing countries, unique QIDs and 300 city roles without duplicate capitals',()=>{
  assert.equal(inputs.catalogue.entities.filter(e=>e.kind==='country').length,197);
  assert.equal(inputs.catalogue.entities.filter(e=>e.kind==='territory').length,35);
  assert.equal(inputs.catalogue.entities.filter(e=>e.attributes.roles?.value?.includes('city')).length,300);
  const qids=inputs.catalogue.entities.map(e=>e.wikidata_qid).filter(Boolean);
  assert.equal(new Set(qids).size,qids.length);
  for(const country of inputs.catalogue.entities.filter(e=>e.kind==='country')) {
    assert.ok(country.attributes.capital_city_ids.value.length,`Missing capital link: ${country.id}`);
    for(const id of country.attributes.capital_city_ids.value)assert.ok(entity(id).attributes.capital_of.value.includes(country.id));
  }
  assert.equal(entity('196').wikidata_qid,'Q229');
  assert.ok(entity('702').attributes.roles.value.includes('city'));
  assert.ok(entity('702').attributes.capital_of.value.includes('702'));
  assert.ok(inputs.filters.every(f=>f.enabled===false));
});

test('Wikidata resolves known source gaps without changing imported raw language data',()=>{
  assert.deepEqual(entity('040').attributes.languages.value,{bar:'Austro-Bavarian German'});
  assert.ok(entity('040').attributes.official_languages.value.includes('Q188'));
  assert.ok(entity('583').attributes.currency_qids.value.includes('Q4917'));
  assert.equal(entity('702').attributes.driving_side.value,'left');
  assert.equal(evaluate(entity('620'),filter('member-cplp')),true);
  assert.equal(evaluate(entity('024'),filter('member-opec')),false);
  assert.equal(evaluate(entity('826'),filter('member-eu')),false);
  assert.equal(evaluate(entity('752'),filter('member-nato')),true);
});

test('polygon intersections handle hemispheres and the antimeridian rather than centroids',()=>{
  const shape=points=>({type:'Polygon',coordinates:[points]});
  const cross=geometryFacts(shape([[10,-2],[12,-2],[12,2],[10,2],[10,-2]]));
  assert.equal(cross.equator,true);assert.equal(cross.north,true);assert.equal(cross.south,true);assert.equal(cross.prime_meridian,false);
  const seam=geometryFacts(shape([[179,-2],[-179,-2],[-179,2],[179,2],[179,-2]]));
  assert.equal(seam.prime_meridian,false);assert.equal(seam.east,true);assert.equal(seam.west,true);
  assert.equal(geometryFacts(null),null);
  assert.equal(entity('678').attributes.geography.value.equator,null);
});

test('city filters require their region and treat absent altitude as unknown',()=>{
  const city=inputs.catalogue.entities.find(e=>e.kind==='city'&&e.attributes.continent.value==='asia');
  assert.equal(evaluate(city,filter('city-capital-europa')),null);
  const modified={...city,attributes:{...city.attributes,altitude_m:{value:null}}};
  assert.equal(evaluate(modified,filter('city-altitude-1000-asia')),null);
});

test('robust pageviews suppress peaks and do not invent absent observations',()=>{
  const normal=robustMonthlyMean(Array(24).fill(100));
  const peak=robustMonthlyMean([...Array(23).fill(100),10000000]);
  assert.equal(normal.value,100);assert.equal(peak.value,100);
  assert.equal(robustMonthlyMean([null,undefined,NaN]),null);
  assert.equal(robustMonthlyMean([0,0]).value,0);
});

test('fame records redistributed weights and normalizes to (0,1]',()=>{
  const value=fameValue({pageviews:1000,sitelinks:50,population:null});
  assert.ok(Math.abs(value.weights.pageviews-0.625)<1e-12);
  assert.ok(Math.abs(value.weights.sitelinks-0.375)<1e-12);
  const exact=0.5*Math.log1p(1000)+0.3*Math.log1p(50)+0.2*Math.log1p(1000000);
  assert.ok(Math.abs(fameValue({pageviews:1000,sitelinks:50,population:1000000}).raw-exact)<1e-10);
  const rows=normalizeFame([{entity_id:'a',raw:1},{entity_id:'b',raw:3}]);
  assert.equal(rows[0].fame,1/3);assert.equal(rows[1].fame,1);
  assert.throws(()=>normalizeFame([{entity_id:'a',raw:1}],[{entity_id:'a',value:0.5,reason:''}]));
});

test('SVG measurements keep Croatia stars small and correctly render marker-only US stars',async()=>{
  const {parse}=await import('yaml');
  const masks=parse(await readFile(new URL('../data/curated/flag-symbols.yaml',import.meta.url),'utf8'));
  const hr=flagMeasurements(await readFile(new URL('../public/flags/hr.svg',import.meta.url),'utf8'),masks.regions.HRV);
  const us=flagMeasurements(await readFile(new URL('../public/flags/us.svg',import.meta.url),'utf8'),masks.regions.USA);
  assert.ok(hr.star_fraction>0&&hr.star_fraction<0.002);
  assert.ok(areaAssociation(hr.star_fraction)<0.05);
  assert.ok(us.star_fraction>hr.star_fraction*10);
  assert.ok(areaAssociation(us.star_fraction)>areaAssociation(hr.star_fraction));
  assert.throws(()=>flagMeasurements('<svg><image href="https://example.com/x.png"/></svg>'));
});

test('LLM JSON cannot create validity, duplicate associations or out-of-range values',()=>{
  const data=validateAssociationResponse({associations:[{entity_id:'a',association:0.4},{entity_id:'alien',association:1},{entity_id:'a',association:0.9},{entity_id:'b',association:2}]},['a','b']);
  assert.deepEqual(data.rows,[{entity_id:'a',association:0.4}]);
  assert.deepEqual(data.missing,['b']);assert.equal(data.ignored.length,3);
  assert.throws(()=>validateAssociationResponse({text:'not an array'},['a']));
  assert.throws(()=>validateReviewedOverrides([{entity_id:'a',filter_id:'f',association:0.5,method:'manual',reason:'',reviewed_at:'2026-11-18'}],new Set(['a:f'])));
});

test('only objective or reviewed associations are eligible; drafts and invalid matches never are',()=>{
  const base={matches:true,association:0.5,association_method:'objective',reviewed_at:null};
  assert.equal(usableAssociation(base),true);
  assert.equal(usableAssociation({...base,association_method:'llm_draft'}),false);
  assert.equal(usableAssociation({...base,association_method:'manual'}),false);
  assert.equal(usableAssociation({...base,association_method:'manual',reviewed_at:'2026-11-18'}),true);
  assert.equal(usableAssociation({...base,override:{value:false}}),false);
  assert.equal(usableAssociation({...base,matches:false}),false);
  assert.ok(associationPrompt(filter('member-cplp'),[entity('620')]).includes('Never decide whether an entity qualifies'));
});


test('reports support cities with no legacy country language fields',()=>{
  const report=makeReport(inputs.catalogue,inputs.filters,inputs.matches,inputs.themes);
  assert.equal(report.kinds.country,197);
  assert.ok(report.languages_pending_review.length>0);
  assert.equal(report.filters.length, inputs.filters.length);
  assert.ok(report.filters.some(filter => filter.id === 'daily-city-more-than-500000-asia'));
});
