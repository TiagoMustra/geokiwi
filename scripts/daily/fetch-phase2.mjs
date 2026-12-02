import { mkdir, writeFile } from 'node:fs/promises';
import { cachedJson, wikidataQuery, wikidataEntities } from './http.mjs';
import { digest } from './catalog.mjs';
const directory=new URL('../../data/daily/phase2/',import.meta.url);
await mkdir(directory,{recursive:true});
const sources={};
const keepClaims=new Set(['P17','P31','P36','P37','P38','P1622','P463','P1365','P1082','P2044','P625','P297','P298','P220','P1448']);
function slim(entities) {
  return Object.fromEntries(Object.entries(entities).map(([id,e])=>[id,{id,lastrevid:e.lastrevid,labels:e.labels,sitelinks:Object.fromEntries(Object.entries(e.sitelinks||{}).map(([site,link])=>[site,{title:link.title}])),claims:Object.fromEntries(Object.entries(e.claims||{}).filter(([p])=>keepClaims.has(p)).map(([p,rows])=>[p,p==='P1082'?[...rows].sort((a,b)=>(b.qualifiers?.P585?.[0]?.datavalue?.value?.time||'').localeCompare(a.qualifiers?.P585?.[0]?.datavalue?.value?.time||'')).slice(0,5):rows]))}]));
}
async function save(name,data,url) {
  const bytes=JSON.stringify(data);
  await writeFile(new URL(name,directory),bytes);
  sources[name]={url,retrieved_at:new Date().toISOString(),sha256:digest(bytes)};
  console.log(`Saved ${name}`);
}
const base='https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/';
for(const filename of ['ne_10m_populated_places_simple.geojson','ne_10m_populated_places.geojson','ne_10m_admin_0_countries.geojson','ne_10m_coastline.geojson']) {
  const url=base+filename;await save(filename,await cachedJson(url),url);
}
const query=`SELECT ?item ?iso2 WHERE { { ?item wdt:P297 ?iso2 } UNION { BIND(wd:Q1246 AS ?item) BIND("XK" AS ?iso2) } }`;
const identities=await wikidataQuery(query);await save('identities.json',identities,'https://query.wikidata.org/sparql');
const countryIds=identities.results.bindings.map(b=>b.item.value.split('/').at(-1));
const countries=await wikidataEntities(countryIds);
await save('country-wikidata.json',slim(countries),'https://www.wikidata.org/w/api.php?action=wbgetentities');
const capitalIds=Object.values(countries).flatMap(e=>(e.claims?.P36||[]).map(s=>s.mainsnak.datavalue?.value?.id).filter(Boolean));
const cities=await cachedJson(base+'ne_10m_populated_places.geojson');
const cityIds=cities.features.map(f=>f.properties.wikidataid||f.properties.WIKIDATAID).filter(q=>/^Q\d+$/.test(q||''));
// Keep a cached candidate pool; selection/merging is a separate deterministic step.
const ranked=cities.features.sort((a,b)=>(b.properties.pop_max||b.properties.POP_MAX||0)-(a.properties.pop_max||a.properties.POP_MAX||0)).slice(0,350);
const selectedIds=ranked.map(f=>f.properties.wikidataid||f.properties.WIKIDATAID).filter(q=>/^Q\d+$/.test(q||''));
await save('city-wikidata.json',slim(await wikidataEntities([...capitalIds,...selectedIds])),'https://www.wikidata.org/w/api.php?action=wbgetentities');
await writeFile(new URL('manifest.json',directory),JSON.stringify({schema_version:1,as_of:'2026-11-18',sources},null,2));
