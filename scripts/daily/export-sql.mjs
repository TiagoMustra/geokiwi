import { mkdir, writeFile } from 'node:fs/promises';
import { loadInputs, root } from './io.mjs';
import { digest } from './catalog.mjs';

// Optional adapter for a trusted SQL connection (e.g. the Supabase integration).
// Generates DML only, never executes it and never embeds credentials.
export function jsonLiteral(value) {
  const json=JSON.stringify(value);
  let tag=`geokiwi_${digest(json).slice(0,16)}`;
  while(json.includes(`$${tag}$`))tag+='x';
  return `$${tag}$${json}$${tag}$::jsonb`;
}
export async function exportSql(options={}) {
  const inputs=await loadInputs(options);
  const directory=new URL('.tools/daily-sql/',root);
  await mkdir(directory,{recursive:true});
  const columns={ id:'text',kind:'text',legacy_catalog:'text',legacy_id:'text',wikidata_qid:'text',names:'jsonb',aliases:'jsonb',codes:'jsonb',attributes:'jsonb',provenance:'jsonb',checked_at:'timestamptz',fame:'double precision',fame_components:'jsonb',model_version:'text' };
  const names=Object.keys(columns);
  const files=[];
  for(let offset=0;offset<inputs.catalogue.entities.length;offset+=20) {
    const rows=inputs.catalogue.entities.slice(offset,offset+20);
    const sql=`insert into public.daily_entities (${names.join(',')})\nselect ${names.join(',')} from jsonb_to_recordset(${jsonLiteral(rows)}) as r(${Object.entries(columns).map(([n,t])=>`${n} ${t}`).join(',')})\non conflict(id) do update set ${names.filter(n=>!['id','fame','fame_components','model_version'].includes(n)).map(n=>`${n}=excluded.${n}`).join(',')};\n`;
    const filename=`entities-${String(offset/20).padStart(2,'0')}.sql`;
    await writeFile(new URL(filename,directory),sql);files.push(filename);
  }
  const filterSql=`insert into public.daily_filters(id,theme_id,family,answer_kind,definition,enabled)\nselect id,theme_id,family,answer_kind,definition,enabled from jsonb_to_recordset(${jsonLiteral(inputs.filters)}) as r(id text,theme_id text,family text,answer_kind text,definition jsonb,enabled boolean)\non conflict(id) do update set theme_id=excluded.theme_id,family=excluded.family,answer_kind=excluded.answer_kind,definition=excluded.definition\nwhere (daily_filters.theme_id,daily_filters.family,daily_filters.answer_kind,daily_filters.definition) is distinct from (excluded.theme_id,excluded.family,excluded.answer_kind,excluded.definition);\n`;
  await writeFile(new URL('filters.sql',directory),filterSql);files.push('filters.sql');
  for(let batch=0;batch<inputs.filters.length;batch+=8){
  const evaluations=inputs.filters.slice(batch,batch+8).map(f=>{
    const rows=inputs.matches.filter(r=>r.filter_id===f.id);
    return {filter_id:f.id,known_ids:rows.map(r=>r.entity_id),true_ids:rows.filter(r=>r.matches).map(r=>r.entity_id)};
  });
  const matchesSql=`begin;
-- Unknown is not false: refuse to discard any manual correction or review.
do $daily_stale_guard$
begin
 if exists (
  select 1 from public.daily_entity_filters m
  join jsonb_to_recordset(${jsonLiteral(evaluations)}) as v(filter_id text,known_ids text[],true_ids text[]) on v.filter_id=m.filter_id
  where not (m.entity_id=any(v.known_ids))
  and (m.override is not null or m.association_method in ('manual','llm_reviewed'))
 ) then raise exception 'Uncomputable previous match has an override/reviewed association; resolve source data first'; end if;
end $daily_stale_guard$;
delete from public.daily_entity_filters m using jsonb_to_recordset(${jsonLiteral(evaluations)}) as v(filter_id text,known_ids text[],true_ids text[])
where m.filter_id=v.filter_id and not (m.entity_id=any(v.known_ids));
with evaluations as (
  select * from jsonb_to_recordset(${jsonLiteral(evaluations)}) as r(filter_id text,known_ids text[],true_ids text[])
)
insert into public.daily_entity_filters(entity_id,filter_id,matches,evidence,checked_at,association,association_method,reviewed_at)
select e.id,f.id,e.id=any(v.true_ids),
 jsonb_build_object('evaluator','daily-phase1-v1','definition',f.definition,'source',
   case when f.definition->>'type' like 'name_%' then e.provenance->'catalogue'
   else e.provenance->'attributes'->(case when f.definition->>'type'='border_count' then 'borders' when f.definition->>'type' like 'attribute_%' then f.definition->>'attribute' else f.definition->>'type' end) end),
 e.checked_at,null,null,null
from evaluations v join public.daily_filters f on f.id=v.filter_id
join public.daily_entities e on e.id=any(v.known_ids)
on conflict(entity_id,filter_id) do update set matches=excluded.matches,
 evidence=excluded.evidence || case when excluded.matches and daily_entity_filters.evidence ? 'association' then jsonb_build_object('association',daily_entity_filters.evidence->'association') else '{}'::jsonb end,
 checked_at=excluded.checked_at,
 association=case when excluded.matches then daily_entity_filters.association else null end,
 association_method=case when excluded.matches then daily_entity_filters.association_method else null end,
 reviewed_at=case when excluded.matches then daily_entity_filters.reviewed_at else null end;
commit;
`;
  const filename=`matches-${String(batch/8).padStart(2,'0')}.sql`;
  await writeFile(new URL(filename,directory),matchesSql);files.push(filename);
  }
  await writeFile(new URL('index.json',directory),JSON.stringify({files,entities:inputs.catalogue.entities.length,filters:inputs.filters.length,matches:inputs.matches.length},null,2));
  return files;
}
if(process.argv[1]&&new URL(`file://${process.argv[1]}`).pathname===new URL(import.meta.url).pathname) {
  try { console.log(JSON.stringify(await exportSql())); } catch(error) { console.error(error.message); process.exitCode=1; }
}
