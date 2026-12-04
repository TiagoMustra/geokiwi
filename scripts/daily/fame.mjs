export function robustMonthlyMean(values,trim=0.1) {
  const valid=values.filter(v=>Number.isFinite(v)&&v>=0).sort((a,b)=>a-b);
  if(!valid.length)return null;
  const cut=Math.floor(valid.length*trim),kept=valid.slice(cut,valid.length-cut||undefined);
  return {value:kept.reduce((a,b)=>a+b,0)/kept.length,observed_months:valid.length,trimmed_each_tail:cut,maximum:valid.at(-1)};
}
export function fameValue({pageviews,sitelinks,population}) {
  const base={pageviews:0.5,sitelinks:0.3,population:0.2};
  const values={pageviews,sitelinks,population};
  const available=Object.keys(base).filter(k=>Number.isFinite(values[k])&&values[k]>=0&&(k!=='population'||values[k]>0));
  if(!available.length)return null;
  const weight=available.reduce((sum,k)=>sum+base[k],0);
  const weights=Object.fromEntries(available.map(k=>[k,base[k]/weight]));
  const raw=available.reduce((sum,k)=>sum+weights[k]*Math.log1p(values[k]),0);
  return raw>0?{raw,weights}:null;
}
export function normalizeFame(rows,overrides=[]) {
  const maximum=Math.max(...rows.map(r=>r.raw||0));
  const byId=new Map(overrides.map(r=>{
    if(typeof r.entity_id!=='string'||!Number.isFinite(r.value)||r.value<=0||r.value>1||typeof r.reason!=='string'||!r.reason.trim()||!/^\d{4}-\d{2}-\d{2}/.test(r.reviewed_at||''))throw Error('Invalid fame override');
    return [r.entity_id,r];
  }));
  if(byId.size!==overrides.length)throw Error('Duplicate fame overrides');
  const validIds=new Set(rows.map(r=>r.entity_id));
  for(const id of byId.keys())if(!validIds.has(id))throw Error(`Unknown fame override entity: ${id}`);
  return rows.map(row=>({...row,fame:byId.get(row.entity_id)?.value??(row.raw>0?row.raw/maximum:null),manual_override:byId.get(row.entity_id)||null}));
}
export function fameReview(rows,entities) {
  const byId=new Map(entities.map(e=>[e.id,e]));
  const decorated=rows.map(r=>({...r,name:byId.get(r.entity_id)?.names.en,kind:byId.get(r.entity_id)?.kind,city_role:byId.get(r.entity_id)?.attributes.roles?.value?.includes('city')===true}));
  const ranking=group=>({top30:group.filter(r=>r.fame!==null).sort((a,b)=>b.fame-a.fame).slice(0,30),bottom30:group.filter(r=>r.fame!==null).sort((a,b)=>a.fame-b.fame).slice(0,30)});
  const candidates=decorated.filter(r=>r.components.pageviews!==null&&r.components.sitelinks!==null);
  const percentile=(array,value)=>array.filter(v=>v<=value).length/(array.length||1);
  const pageRanks=candidates.map(r=>r.components.pageviews),siteRanks=candidates.map(r=>r.components.sitelinks);
  return {countries:ranking(decorated.filter(r=>r.kind==='country')),cities:ranking(decorated.filter(r=>r.kind==='city'||r.city_role)),suspicious20:candidates.map(r=>({...r,signal_gap:Math.abs(percentile(pageRanks,r.components.pageviews)-percentile(siteRanks,r.components.sitelinks))})).sort((a,b)=>b.signal_gap-a.signal_gap).slice(0,20),missing:decorated.filter(r=>r.fame===null||r.components.errors.length)};
}
