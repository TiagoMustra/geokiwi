import { readFile,readdir,writeFile } from 'node:fs/promises';
import { parse,stringify } from 'yaml';
import { currentStatements,claimValue } from './http.mjs';
import { geometryFacts,coastlineIndex,coastalDistanceKm } from './geography.mjs';
import { digest } from './catalog.mjs';

const root=new URL('../../',import.meta.url);
const fact=(value,status='source_reported',extra={})=>({value,status,...extra});
const ids=(e,p)=>[...new Set(currentStatements(e,p).map(s=>claimValue(s)?.id).filter(Boolean))];
export function latestPopulation(entity) {
  return currentStatements(entity,'P1082').map(s=>({value:Number(claimValue(s)?.amount),time:s.qualifiers?.P585?.[0]?.datavalue?.value?.time,statement:s.id}))
    .filter(r=>Number.isFinite(r.value)&&r.value>0&&r.time&&r.time.slice(1)<='2026-11-18T23:59:59Z')
    .sort((a,b)=>b.time.localeCompare(a.time))[0]||null;
}
const point=e=>currentStatements(e,'P625').map(claimValue).find(p=>p&&Number.isFinite(p.longitude)&&Number.isFinite(p.latitude)&&(!p.globe||p.globe.endsWith('/Q2')));

export async function enrichCatalogue(catalogue) {
  const dir=new URL('data/daily/phase2/',root);
  const manifest=JSON.parse(await readFile(new URL('manifest.json',dir),'utf8'));
  const read=async name=>{const bytes=await readFile(new URL(name,dir));if(digest(bytes)!==manifest.sources[name]?.sha256)throw Error(`Phase-2 checksum mismatch: ${name}`);return JSON.parse(bytes);};
  const [identities,countryData,cityData,dictionary,countryGeometry,cityGeometry,coast]=await Promise.all([
    'identities.json','country-wikidata.json','city-wikidata.json','dictionaries.json','ne_10m_admin_0_countries.geojson','ne_10m_populated_places.geojson','ne_10m_coastline.geojson'
  ].map(read));
  const curated={};
  for(const name of (await readdir(new URL('data/curated/',root))).filter(f=>f.endsWith('.yaml')))curated[name]=parse(await readFile(new URL(`data/curated/${name}`,root),'utf8'));
  const organisations=curated['organisations.yaml'].organisations;
  const history=curated['history.yaml'],enclaves=curated['enclaves.yaml'];
  const label=q=>dictionary[q]?.labels?.en?.value||q;
  const byIso=new Map(catalogue.entities.map(e=>[e.codes.iso3||e.codes.local_iso3,e]));
  const byIso2=new Map(catalogue.entities.map(e=>[e.codes.iso2||e.codes.local_iso2,e]));
  const observations=Map.groupBy(identities.results.bindings,r=>r.iso2.value.toLowerCase());
  const discrepancies=[],unknowns=[];
  const source={source:'Wikidata',snapshot:manifest.sources['country-wikidata.json'],as_of:manifest.as_of};
  const curatedRows={schema_version:1,checked_at:manifest.as_of,source:'Wikidata current non-deprecated statements; snapshot/checksum in data/daily/phase2/manifest.json',definition:'National-level official-language statements exclude statements explicitly scoped to a regional jurisdiction. Raw/regional statements are preserved separately.',entities:[]};
  const geometryMap=new Map();
  for(const f of countryGeometry.features) {
    const p=f.properties;
    for(const code of [p.ISO_A3,p.ISO_A3_EH,p.ADM0_A3])if(code&&code!==-99&&!geometryMap.has(code))geometryMap.set(code,f.geometry);
    if(p.WIKIDATAID==='Q1246')geometryMap.set('UNK',f.geometry);
  }
  const capitalLinks=[];
  for(const entity of catalogue.entities) {
    const iso3=entity.codes.iso3||entity.codes.local_iso3,iso2=entity.codes.iso2||entity.codes.local_iso2;
    const candidates=[...new Set((observations.get(iso2)||[]).map(r=>r.item.value.split('/').at(-1)))];
    const exactCode=candidates.filter(q=>currentStatements(countryData[q],'P298').some(s=>claimValue(s)===iso3));
    const q=exactCode.length===1?exactCode[0]:candidates.length===1?candidates[0]:entity.wikidata_qid;
    entity.wikidata_qid=q||null;
    const wd=countryData[q];
    const national=currentStatements(wd,'P37').filter(s=>!s.qualifiers?.P518&&!s.qualifiers?.P1001);
    const languages=[...new Set(national.map(s=>claimValue(s)?.id).filter(Boolean))];
    const currencies=ids(wd,'P38');
    const rawSides=ids(wd,'P1622');
    const sideNames=rawSides.map(q=>label(q).toLowerCase());
    const drive=[...new Set(sideNames.map(n=>/^left(?:\b|-)/.test(n)?'left':/^right(?:\b|-)/.test(n)?'right':null).filter(Boolean))];
    const oldLang=entity.attributes.languages.value||{};
    const languageCodes=languages.map(q=>({qid:q,name:label(q),code:ids(dictionary[q],'P220')[0]||currentStatements(dictionary[q],'P220').map(claimValue)[0]||null}));
    const currencyCodes=currencies.map(q=>({qid:q,name:label(q),code:currentStatements(dictionary[q],'P498').map(claimValue)[0]||null}));
    const nationalCodes=languageCodes.map(l=>l.code).filter(Boolean);
    if(nationalCodes.length&&Object.keys(oldLang).some(code=>!nationalCodes.includes(code)))discrepancies.push({entity_id:entity.id,attribute:'official_languages',mledoze:Object.keys(oldLang),wikidata:nationalCodes});
    entity.attributes.official_languages=fact(languages.length?languages:null,languages.length?'wikidata_P37_national':'unknown');
    entity.attributes.regional_languages=fact(ids(wd,'P37').filter(q=>!languages.includes(q)),'wikidata_P37_qualified');
    entity.attributes.currency_qids=fact(currencies.length?currencies:null,currencies.length?'wikidata_P38':'unknown');
    entity.attributes.driving_side=fact(drive.length===1?drive[0]:null,drive.length===1?'wikidata_P1622':'unknown');
    entity.attributes.population=fact(latestPopulation(wd)?.value??null,'wikidata_dated',latestPopulation(wd)||{});
    const memberships=ids(wd,'P463');
    entity.attributes.organisations=fact(organisations.filter(o=>o.members.includes(iso3)).map(o=>o.id),'official_lists');
    for(const org of organisations)if(org.members.includes(iso3)!==memberships.includes(org.wikidata_qid))discrepancies.push({entity_id:entity.id,attribute:'organisation',organisation:org.id,official:org.members.includes(iso3),wikidata:memberships.includes(org.wikidata_qid),applicability:org.cross_check_applicability});
    entity.attributes.former_colonies=fact(Object.fromEntries(Object.entries(history.former_colonies).map(([power,members])=>[power,members.includes(iso3)?true:null])),'curated_positive_scope_unknown_elsewhere');
    entity.attributes.predecessor_qids=fact(ids(wd,'P1365'),'wikidata_candidates_only');
    entity.attributes.renamed=fact(Boolean(history.renamed_countries[iso3]),'curated_timeline');
    entity.attributes.previous_name=fact(history.renamed_countries[iso3]||null,'curated_timeline');
    entity.attributes.enclave=fact(enclaves.enclaves.includes(iso3),'curated_definition');
    entity.attributes.exclave=fact(enclaves.verified_positive_examples?.[iso3]?true:null,'positive_examples_unknown_elsewhere',{example:enclaves.verified_positive_examples?.[iso3]||null,candidate:enclaves.exclaves.includes(iso3)});
    const geometry=geometryMap.get(iso3),geo=geometryFacts(geometry);
    for(const check of curated['geometry-review.yaml'].small_island_checks.filter(c=>c.iso3===iso3))if(geo&&geo[check.line]!==check.expected){unknowns.push({entity_id:entity.id,attribute:check.line,reason:'Small-island geometry disagrees with source expectation',source:check.source});geo[check.line]=null;}
    if(!geo)unknowns.push({entity_id:entity.id,attribute:'geometry',reason:'No matching Natural Earth polygon'});
    entity.attributes.geography=fact(geo,geo?'polygon_intersection':'unknown');
    const caps=ids(wd,'P36');
    for(const cityQid of caps)capitalLinks.push({country:entity,cityQid});
    curatedRows.entities.push({entity_id:entity.id,qid:q,driving_side:entity.attributes.driving_side.value,official_languages:languageCodes,currencies:currencyCodes,source:`https://www.wikidata.org/wiki/${q}`,revision:wd?.lastrevid||null});
    for(const attribute of ['official_languages','regional_languages','currency_qids','driving_side','population','predecessor_qids'])entity.provenance.attributes[attribute]=source;
    for(const attribute of ['organisations','former_colonies','renamed','previous_name','enclave','exclave'])entity.provenance.attributes[attribute]={source:'data/curated/',checked_at:manifest.as_of};
    entity.provenance.attributes.geography={source:manifest.sources['ne_10m_admin_0_countries.geojson'],small_island_policy:'data/curated/geometry-review.yaml'};
    for(const attribute of ['official_languages','currency_qids','driving_side','population'])if(entity.attributes[attribute].value===null)unknowns.push({entity_id:entity.id,attribute,reason:'No unambiguous current source statement'});
  }
  const existingCountriesByQid=new Map(catalogue.entities.filter(e=>e.wikidata_qid).map(e=>[e.wikidata_qid,e]));
  const neByQid=new Map(cityGeometry.features.filter(f=>/^Q\d+$/.test(f.properties.WIKIDATAID||'')).map(f=>[f.properties.WIKIDATAID,f]));
  const neByCountry=Map.groupBy(cityGeometry.features,f=>f.properties.ADM0_A3);
  const largest=new Map([...neByCountry].map(([code,rows])=>[code,rows.reduce((best,f)=>(f.properties.POP_MAX||0)>(best?.properties.POP_MAX||0)?f:best,null)?.properties.WIKIDATAID]));
  const index=coastlineIndex(coast.features),cities=new Map();
  function city(q,country,feature=null) {
    if(cities.has(q))return cities.get(q);
    const wd=cityData[q]||countryData[q];
    const ne=feature||neByQid.get(q),p=ne?.properties;
    const coordinate=point(wd);
    const coordinates=coordinate?[coordinate.longitude,coordinate.latitude]:ne?.geometry.coordinates;
    if(!coordinates){unknowns.push({qid:q,attribute:'capital_city',reason:'No verified coordinates'});return null;}
    const row=existingCountriesByQid.get(q)||{id:`city-${q.toLowerCase()}`,kind:'city',legacy_catalog:'wikidata',legacy_id:q,wikidata_qid:q,names:{pt:wd?.labels?.pt?.value||p?.NAME_PT||wd?.labels?.en?.value||p?.NAME,en:wd?.labels?.en?.value||p?.NAME_EN||p?.NAME},aliases:{all:[...new Set([p?.NAME,p?.NAMEASCII,wd?.labels?.en?.value,wd?.labels?.pt?.value].filter(Boolean))]},codes:{},attributes:{},provenance:{catalogue:{source:'Natural Earth / Wikidata',qid:q},attributes:{}},checked_at:manifest.sources['city-wikidata.json'].retrieved_at,fame:null,fame_components:{},model_version:null};
    const pop=latestPopulation(wd);
    const altitude=currentStatements(wd,'P2044').map(claimValue).find(v=>v?.unit?.endsWith('/Q11573'));
    const distance=coastalDistanceKm(coordinates,index);
    row.attributes.roles=fact(['city',...(row.kind==='country'?['country']:[])]);
    row.attributes.coordinates=fact(coordinates,'wikidata_or_natural_earth');
    row.attributes.country_ids=fact(country?[country.id]:[]);
    row.attributes.continent=fact(country?.attributes.continent.value??null);
    row.attributes.capital_of=fact([]);
    row.attributes.population=pop?fact(pop.value,'wikidata_dated',pop):fact(p?.POP_MAX>0?p.POP_MAX:null,'natural_earth_settlement_estimate_undated');
    row.attributes.altitude_m=fact(altitude?Number(altitude.amount):null,altitude?'wikidata_metres':'unknown');
    row.attributes.coastal=fact(distance===null||Math.abs(distance-20)<2?null:distance<=20,'centre_distance_estimate',{distance_km:distance,threshold_km:20,definition:'City centre within 20 km of Natural Earth marine coastline; 18-22 km is uncertain.'});
    row.attributes.largest_city=fact(country&&largest.has(country.codes.iso3)?largest.get(country.codes.iso3)===q:null,'same_natural_earth_population_catalogue');
    for(const attr of ['roles','coordinates','country_ids','continent','capital_of','population','altitude_m','coastal','largest_city'])row.provenance.attributes[attr]={source:manifest.sources['city-wikidata.json'],natural_earth:manifest.sources['ne_10m_populated_places.geojson'],qid:q};
    cities.set(q,row);return row;
  }
  for(const link of capitalLinks) {
    const c=city(link.cityQid,link.country);
    if(c&&!c.attributes.capital_of.value.includes(link.country.id))c.attributes.capital_of.value.push(link.country.id);
  }
  // Capitals missing from P36 are retained via the original verified GeoNames point.
  for(const country of catalogue.entities)if(![...cities.values()].some(c=>c.attributes.capital_of.value.includes(country.id))) {
    const code=country.codes.iso3||country.codes.local_iso3;
    const ne=(neByCountry.get(code)||[]).find(f=>f.properties.ADM0CAP===1);
    if(ne?.properties.WIKIDATAID){const c=city(ne.properties.WIKIDATAID,country,ne);if(c)c.attributes.capital_of.value.push(country.id);}
    else unknowns.push({entity_id:country.id,attribute:'capital_city',reason:'Capital-city identity needs review; original capital name/coordinates are retained'});
  }
  for(const f of [...cityGeometry.features].sort((a,b)=>(b.properties.POP_MAX||0)-(a.properties.POP_MAX||0))) {
    if(cities.size>=300)break;
    const q=f.properties.WIKIDATAID,country=byIso.get(f.properties.ADM0_A3)||byIso2.get(f.properties.ISO_A2?.toLowerCase());
    if(/^Q\d+$/.test(q||'')&&country)city(q,country,f);
  }
  for(const country of catalogue.entities)country.attributes.capital_city_ids=fact([...cities.values()].filter(c=>c.attributes.capital_of.value.includes(country.id)).map(c=>c.id),'capital_city_relationship');
  const extra=[...cities.values()].filter(c=>!existingCountriesByQid.has(c.wikidata_qid));
  catalogue.entities.push(...extra);
  catalogue.conflicts.push(...discrepancies);
  catalogue.phase2_unknowns=unknowns;
  catalogue.city_count=cities.size;
  await writeFile(new URL('data/curated/country-facts.yaml',root),stringify(curatedRows));
  await writeFile(new URL('data/curated/capitals.yaml',root),stringify({schema_version:1,checked_at:manifest.as_of,source:'Wikidata P36 linked to the same city entities; Natural Earth/GeoNames fallback and missing cases in reports.',relationships:catalogue.entities.filter(e=>e.attributes.capital_city_ids).map(e=>({country_id:e.id,city_ids:e.attributes.capital_city_ids.value}))}));
  return catalogue;
}
