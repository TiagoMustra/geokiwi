import { readFile,writeFile,mkdir } from 'node:fs/promises';
import { parse } from 'yaml';
import { loadInputs,root,databaseClient,fail } from './io.mjs';
import { cachedJson } from './http.mjs';
import { robustMonthlyMean,fameValue,normalizeFame,fameReview } from './fame.mjs';
import { digest } from './catalog.mjs';

try {
  const inputs=await loadInputs();
  const snapshotDir=new URL('data/daily/phase2/',root);
  const countryData=JSON.parse(await readFile(new URL('country-wikidata.json',snapshotDir),'utf8'));
  const cityData=JSON.parse(await readFile(new URL('city-wikidata.json',snapshotDir),'utf8'));
  const wd={...countryData,...cityData};
  const asOf=process.argv.find(a=>a.startsWith('--as-of='))?.slice(8)||'2026-11-18';
  const monthCount=Number(process.argv.find(a=>a.startsWith('--months='))?.slice(9)||24);
  if(![24,25,26,27,28,29,30,31,32,33,34,35,36].includes(monthCount)||!/^\d{4}-\d{2}-\d{2}$/.test(asOf))throw Error('Use 24-36 complete months and an ISO as-of date');
  const end=new Date(`${asOf}T00:00:00Z`);end.setUTCDate(1);end.setUTCMonth(end.getUTCMonth()-1);
  const start=new Date(end);start.setUTCMonth(start.getUTCMonth()-monthCount+1);
  const stamp=date=>date.toISOString().slice(0,7).replace('-','')+'0100';
  const modelVersion=`daily-fame-v1-log1p-trim10-max-${monthCount}m-${asOf}`;
  const rows=[];
  const outputDir=new URL('data/daily/phase3/',root);await mkdir(outputDir,{recursive:true});
  for(const entity of inputs.catalogue.entities) {
    const q=wd[entity.wikidata_qid],byLanguage={},errors=[];
    for(const language of ['en','pt','es','fr']) {
      const title=q?.sitelinks?.[`${language}wiki`]?.title;
      if(!title){byLanguage[language]={status:'no_sitelink',mean:null};continue;}
      const url=`https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/${language}.wikipedia.org/all-access/user/${encodeURIComponent(title.replaceAll(' ','_'))}/monthly/${stamp(start)}/${stamp(end)}`;
      try {
        const data=await cachedJson(url,{intervalMs:600});
        const series=(data.items||[]).map(item=>({month:item.timestamp,views:item.views}));
        const summary=robustMonthlyMean(series.map(r=>r.views));
        byLanguage[language]={title,url,series,...summary,mean:summary?.value??null,status:summary&&summary.observed_months>=Math.min(18,monthCount)?'available':'insufficient_history'};
      } catch(error) {
        errors.push({language,status:error.status||null,message:error.message});
        byLanguage[language]={title,status:'unavailable',mean:null};
      }
    }
    const available=Object.values(byLanguage).filter(r=>r.status==='available');
    const noArticles=q&&Object.values(byLanguage).every(r=>r.status==='no_sitelink');
    const pageviews=available.length?available.reduce((sum,r)=>sum+r.mean,0):noArticles?0:null;
    const sitelinks=q?Object.keys(q.sitelinks||{}).length:null;
    const population=entity.attributes.population?.value??null;
    const components={pageviews,sitelinks,population,by_language:byLanguage,errors,as_of:asOf,window:{start:stamp(start),end:stamp(end),months:monthCount},robust_method:'10% trimmed mean of each language monthly series, then sum',redirects_aggregated:false,population_source:entity.provenance.attributes.population||null};
    // API errors are not an excuse to replace measured pageviews by a population proxy.
    const value=errors.length?null:fameValue(components);
    rows.push({entity_id:entity.id,raw:value?.raw??null,weights:value?.weights??null,components});
    if(rows.length%10===0){console.log(`Fame: ${rows.length}/${inputs.catalogue.entities.length}`);await writeFile(new URL('.tools/fame-progress.json',root),JSON.stringify(rows));}
  }
  const overrides=parse(await readFile(new URL('data/curated/fame-overrides.yaml',root),'utf8')).overrides;
  const normalized=normalizeFame(rows,overrides);
  const result={model_version:modelVersion,catalogue_sha256:digest(await readFile(new URL('data/daily/phase2/catalogue.json',root))),rows:normalized};
  await writeFile(new URL('fame.json',outputDir),JSON.stringify(result));
  const review=fameReview(normalized,inputs.catalogue.entities);
  await writeFile(new URL('reports/daily-fame.json',root),JSON.stringify(review,null,2));
  if(process.argv.includes('--write')) {
    const client=databaseClient();
    for(const row of normalized) {
      if(row.fame===null)continue;
      const {error}=await client.from('daily_entities').update({fame:row.fame,fame_components:{...row.components,weights:row.weights,raw_score:row.raw,manual_override:row.manual_override},model_version:modelVersion}).eq('id',row.entity_id);
      if(error)throw Error(error.message);
    }
  }
  console.log(JSON.stringify({model_version:modelVersion,...Object.fromEntries(['countries','cities'].map(k=>[k,{top30:review[k].top30.map(r=>({id:r.entity_id,name:r.name,fame:r.fame})),bottom30:review[k].bottom30.map(r=>({id:r.entity_id,name:r.name,fame:r.fame}))}])),suspicious20:review.suspicious20.map(r=>({id:r.entity_id,name:r.name,gap:r.signal_gap})),missing:review.missing.length},null,2));
}catch(error){fail(error);}
