import { readFile,writeFile } from 'node:fs/promises';
import { stringify } from 'yaml';
import { loadInputs,root } from './io.mjs';
import { enrichCatalogue } from './enrich.mjs';
import { digest } from './catalog.mjs';
const inputs=await loadInputs({phase:'1'});
const catalogue=await enrichCatalogue(inputs.catalogue);
const paths=['data/daily/phase2/manifest.json','data/curated/organisations.yaml','data/curated/history.yaml','data/curated/enclaves.yaml','data/curated/geometry-review.yaml'];
const checksums=Object.fromEntries(await Promise.all(paths.map(async p=>[p,digest(await readFile(new URL(p,root)))])));
await writeFile(new URL('data/daily/phase2/catalogue.json',root),JSON.stringify({inputs:checksums,catalogue}));
const themes={};const filters=[];
function add(id,theme,kind,definition,family='geography') {
  themes[theme]={min_answers:15};
  filters.push({id,theme_id:theme,family,answer_kind:kind,enabled:false,definition});
}
const orgs=catalogue.entities[0].attributes.organisations;
const {parse}=await import('yaml');
const organisations=parse(await readFile(new URL('data/curated/organisations.yaml',root),'utf8'));
for(const org of organisations.organisations)add(`member-${org.id}`,'organisations','country',{type:'attribute_contains',attribute:'organisations',value:org.id},'politics');
for(const power of ['PRT','ESP','GBR','FRA'])add(`former-colony-${power.toLowerCase()}`,'colonial-history','country',{type:'attribute_boolean',attribute:'former_colonies',key:power,value:true},'history');
for(const side of ['left','right'])add(`driving-${side}`,'driving','country',{type:'attribute_contains',attribute:'driving_side',value:side},'society');
for(const [attribute,theme,prefix] of [['official_languages','languages','official-language'],['currency_qids','currencies','currency']]) {
  const counts=new Map();
  for(const e of catalogue.entities.filter(e=>e.kind==='country'))for(const q of e.attributes[attribute].value||[])counts.set(q,(counts.get(q)||0)+1);
  for(const [qid]of [...counts].sort((a,b)=>b[1]-a[1]).slice(0,15))add(`${prefix}-${qid.toLowerCase()}`,theme,'country',{type:'attribute_contains',attribute,value:qid},'society');
}
for(const attribute of ['renamed','enclave','exclave'])add(`country-${attribute}`,attribute,'country',{type:'attribute_boolean',attribute,value:true},'history');
add('microstate-area-1000','microstates','country',{type:'area_km2',max:1000,max_inclusive:false},'geography');
for(const key of ['north','south','east','west','equator','tropic_cancer','tropic_capricorn','prime_meridian'])add(`geo-${key.replaceAll('_','-')}`,'hemispheres-lines','country',{type:'attribute_boolean',attribute:'geography',key,value:true});
for(const region of ['africa','asia','europa','americas','oceania']) {
  const scope={region};
  add(`city-capital-${region}`,'capitals','city',{type:'attribute_nonempty',attribute:'capital_of',scope});
  add(`city-million-${region}`,'city-population','city',{type:'attribute_number',attribute:'population',min:1000000,scope});
  add(`city-altitude-1000-${region}`,'city-altitude','city',{type:'attribute_number',attribute:'altitude_m',min:1000,scope});
  add(`city-coast-20km-${region}`,'city-coast','city',{type:'attribute_boolean',attribute:'coastal',value:true,scope});
  add(`city-largest-${region}`,'city-largest','city',{type:'attribute_boolean',attribute:'largest_city',value:true,scope});
  add(`territory-driving-left-${region}`,'territories','territory',{type:'attribute_contains',attribute:'driving_side',value:'left',scope});
}
await writeFile(new URL('filters/expanded.yaml',root),stringify({schema_version:1,themes,filters}));
console.log(JSON.stringify({entities:catalogue.entities.length,kinds:Object.fromEntries(['country','territory','city'].map(k=>[k,catalogue.entities.filter(e=>e.kind===k).length])),city_roles:catalogue.city_count,new_filters:filters.length,unknowns:catalogue.phase2_unknowns.length,discrepancies:catalogue.conflicts.length},null,2));
