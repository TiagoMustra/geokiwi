import { readFile,writeFile,mkdir } from 'node:fs/promises';
import { root,loadInputs } from './io.mjs';
import { jsonLiteral } from './export-sql.mjs';
import { digest } from './catalog.mjs';
// Generated DML for a trusted SQL connection; no execution and no credentials.
await mkdir(new URL('.tools/daily-enrichment-sql/',root),{recursive:true});
const files=[];
let fame;
try{fame=JSON.parse(await readFile(new URL('data/daily/phase3/fame.json',root),'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
if(fame&&fame.catalogue_sha256!==digest(await readFile(new URL('data/daily/phase2/catalogue.json',root))))throw Error('Fame catalogue is stale; rerun daily:fame (cached)');
if(fame)for(let offset=0;offset<fame.rows.length;offset+=50) {
  const rows=fame.rows.slice(offset,offset+50).filter(r=>r.fame!==null).map(r=>({id:r.entity_id,fame:r.fame,model_version:fame.model_version,fame_components:{...r.components,weights:r.weights,raw_score:r.raw,manual_override:r.manual_override}}));
  const name=`fame-${String(offset/50).padStart(2,'0')}.sql`;
  await writeFile(new URL(`.tools/daily-enrichment-sql/${name}`,root),`update public.daily_entities e set fame=r.fame,fame_components=r.fame_components,model_version=r.model_version from jsonb_to_recordset(${jsonLiteral(rows)}) as r(id text,fame double precision,fame_components jsonb,model_version text) where e.id=r.id;`);files.push(name);
}
let associations;
try{associations=JSON.parse(await readFile(new URL('data/daily/phase4/associations.json',root),'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
if(associations)for(let offset=0;offset<associations.rows.length;offset+=300){
  const rows=associations.rows.slice(offset,offset+300);
  const name=`associations-${String(offset/300).padStart(2,'0')}.sql`;
  await writeFile(new URL(`.tools/daily-enrichment-sql/${name}`,root),`update public.daily_entity_filters m set association=r.association,association_method=r.association_method,reviewed_at=r.reviewed_at,evidence=m.evidence||jsonb_build_object('association',r.evidence) from jsonb_to_recordset(${jsonLiteral(rows)}) as r(entity_id text,filter_id text,association numeric,association_method text,reviewed_at timestamptz,evidence jsonb) where m.entity_id=r.entity_id and m.filter_id=r.filter_id and m.matches and coalesce((m.override->>'value')::boolean,true) and (m.association_method is null or m.association_method not in ('manual','llm_reviewed') or r.association_method in ('manual','llm_reviewed'));`);files.push(name);
}
await writeFile(new URL('.tools/daily-enrichment-sql/index.json',root),JSON.stringify({files},null,2));
console.log(JSON.stringify({files:files.length}));
