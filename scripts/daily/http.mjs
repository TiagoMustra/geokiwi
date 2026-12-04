import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const cacheRoot=new URL('../../.tools/daily-cache/',import.meta.url);
let lastRequest=0;
export const userAgent='GeoKiwiResearch/1.0 (https://geokiwi.pt; geography learning; offline data import)';
export const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export async function cachedJson(url,{refresh=false,intervalMs=600,headers={}}={}) {
  await mkdir(cacheRoot,{recursive:true});
  const key=createHash('sha256').update(url).digest('hex');
  const file=new URL(`${key}.json`,cacheRoot);
  if(!refresh)try{return JSON.parse(await readFile(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
  for(let attempt=0;attempt<5;attempt++) {
    await sleep(Math.max(0,lastRequest+intervalMs-Date.now()));lastRequest=Date.now();
    let response;
    try{response=await fetch(url,{headers:{'User-Agent':userAgent,Accept:'application/json',...headers},signal:AbortSignal.timeout(90000)});}catch(error){if(attempt===4)throw error;await sleep(1000*2**attempt);continue;}
    if([429,500,502,503,504].includes(response.status)) {
      const raw=response.headers.get('retry-after');
      const delay=raw?(Number.isFinite(Number(raw))?Number(raw)*1000:Math.max(0,Date.parse(raw)-Date.now())):1000*2**attempt;
      if(attempt===4)throw Error(`HTTP ${response.status}: ${new URL(url).hostname}`);
      await sleep(Math.min(60000,Math.max(delay,1000)));continue;
    }
    if(!response.ok)throw Object.assign(Error(`HTTP ${response.status}: ${new URL(url).hostname}`),{status:response.status});
    const data=await response.json();
    await writeFile(file,JSON.stringify(data));
    return data;
  }
}
export async function wikidataQuery(query) {
  return cachedJson(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`,{headers:{Accept:'application/sparql-results+json'},intervalMs:1100});
}
export function currentStatements(entity,property,at='2026-11-18T23:59:59Z') {
  const statements=(entity?.claims?.[property]||[]).filter(s=>s.rank!=='deprecated'&&s.mainsnak.snaktype==='value'
    && !(s.qualifiers?.P582||[]).some(q=>q.datavalue?.value?.time?.slice(1)<=at)
    && !(s.qualifiers?.P580||[]).some(q=>q.datavalue?.value?.time?.slice(1)>at));
  return statements;
}
export const claimValue=statement=>statement?.mainsnak?.datavalue?.value;
export async function wikidataEntities(ids) {
  const unique=[...new Set(ids.filter(id=>/^Q[1-9][0-9]*$/.test(id)))];
  const all={};
  for(let offset=0;offset<unique.length;offset+=20) {
    const url=`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels|claims|sitelinks&languages=en|pt|es|fr&ids=${unique.slice(offset,offset+20).join('|')}`;
    const data=await cachedJson(url);
    if(data.error||!data.entities)throw Error(`Wikidata entity batch failed: ${data.error?.code||'missing entities'}`);
    Object.assign(all,data.entities);
    console.log(`Wikidata: ${Math.min(offset+20,unique.length)}/${unique.length}`);
  }
  return all;
}
