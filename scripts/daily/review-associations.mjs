import { readFile,writeFile } from 'node:fs/promises';
import { loadInputs,root } from './io.mjs';
import { usableAssociation,describeFilter } from './association.mjs';
const inputs=await loadInputs();
const associations=JSON.parse(await readFile(new URL('data/daily/phase4/associations.json',root),'utf8'));
let fameRows=[];try{fameRows=JSON.parse(await readFile(new URL('data/daily/phase3/fame.json',root),'utf8')).rows;}catch(error){if(error.code!=='ENOENT')throw error;}
const fame=new Map(fameRows.map(r=>[r.entity_id,r.fame]));
const byPair=new Map(associations.rows.map(r=>[`${r.entity_id}:${r.filter_id}`,r]));
const byEntity=new Map(inputs.catalogue.entities.map(e=>[e.id,e]));
const byFilter=new Map(inputs.filters.map(f=>[f.id,f]));
const columns=['filter_id','description','entity_id','name','fame','association','method','eligible','suspect','reason'];
const csv=value=>{
  let s=String(value??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;
  return '"'+s.replaceAll('"','""')+'"';
};
const rows=inputs.matches.filter(m=>m.matches).map(match=>{
  const association=byPair.get(`${match.entity_id}:${match.filter_id}`),f=fame.get(match.entity_id)??null;
  const a=association?.association??null;
  const suspect=a!==null&&f!==null&&Math.abs(a-f)>0.4;
  return {filter_id:match.filter_id,description:describeFilter(byFilter.get(match.filter_id)),entity_id:match.entity_id,name:byEntity.get(match.entity_id).names.en,fame:f,association:a,method:association?.association_method||'pending',eligible:association?usableAssociation({...association,matches:true}):false,suspect,reason:suspect?'Large association/fame gap; review, not automatically an error':a===null?'Association pending':f===null?'Fame pending':''};
});
await writeFile(new URL('reports/daily-association-review.csv',root),[columns.join(','),...rows.map(r=>columns.map(k=>csv(r[k])).join(','))].join('\n')+'\n');
await writeFile(new URL('reports/daily-association-summary.json',root),JSON.stringify({rows:rows.length,eligible:rows.filter(r=>r.eligible).length,pending:rows.filter(r=>r.association===null).length,suspect:rows.filter(r=>r.suspect),problems:associations.problems},null,2));
console.log(JSON.stringify({rows:rows.length,eligible:rows.filter(r=>r.eligible).length,pending:rows.filter(r=>r.association===null).length,suspect:rows.filter(r=>r.suspect).length}));
