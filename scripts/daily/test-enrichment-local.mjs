import { spawnSync } from 'node:child_process';
import { readFile,writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { exportSql } from './export-sql.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
const env={...process.env,PATH:`/Applications/Docker.app/Contents/Resources/bin:${process.env.PATH}`};
const hash=s=>createHash('sha256').update(s).digest('hex');
function run(command,args,input){const r=spawnSync(command,args,{cwd:root,env,input,encoding:'utf8',maxBuffer:64*1024*1024});if(r.status!==0)throw Error(([r.stdout,r.stderr].filter(Boolean).join('\n')||'Command failed').replace(/eyJ[A-Za-z0-9_.-]+/g,'<redacted>'));return r.stdout;}
const sql=query=>run('docker',['exec','-i','supabase_db_geokiwi-phase1','psql','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1','-X','-A','-t','-q'],query).trim();
function assert(value,message){if(!value)throw Error(message);}
try {
  const pass=JSON.parse(await readFile(new URL('../../.tools/daily-local-pass.json',import.meta.url),'utf8'));
  assert(pass.migration_sha256===hash(await readFile(new URL('../../supabase/migrations/202611180001_daily_catalog.sql',import.meta.url))),'Run the phase-1 local tests first');
  console.log(run('node',['--test','tests/daily-enrichment.test.js']));
  const oldFingerprint=()=>sql("select md5(jsonb_build_object('p',(select jsonb_agg(to_jsonb(t) order by id) from public.profiles t),'g',(select jsonb_agg(to_jsonb(t) order by user_id) from public.game_progress t),'d',(select jsonb_agg(to_jsonb(t) order by user_id,challenge_date) from public.daily_completions t))::text);");
  const before=oldFingerprint();
  const imports=()=>{for(const script of ['import-entities','import-filters','compute-matches'])run('node',[`scripts/daily/${script}.mjs`,'--write','--target=local']);};
  imports();
  assert(sql('select count(*) from public.daily_entities')==='528','Unexpected entity count');
  assert(sql('select count(*) from public.daily_filters where enabled')==='0','A filter was activated');
  sql(`update public.daily_entities set fame=0.8,fame_components='{"qa":true}',model_version='qa' where id='620';
    update public.daily_entity_filters set association=0.42,association_method='manual',reviewed_at='2026-11-18',override='{"value":false,"reason":"local preservation test"}',evidence=evidence||'{"association":{"reason":"local preservation test"}}' where entity_id='620' and filter_id='continent-europa';`);
  const snapshot=()=>hash(sql("select jsonb_build_object('e',(select jsonb_agg(to_jsonb(e) order by id) from public.daily_entities e),'f',(select jsonb_agg(to_jsonb(f) order by id) from public.daily_filters f),'m',(select jsonb_agg(to_jsonb(m) order by entity_id,filter_id) from public.daily_entity_filters m));"));
  const first=snapshot();imports();assert(snapshot()===first,'Enrichment rerun reset fame, a reviewed association or a validity override');
  for(const file of await exportSql())sql(await readFile(new URL(`../../.tools/daily-sql/${file}`,import.meta.url),'utf8'));
  assert(snapshot()===first,'SQL adapter differs from Node evaluator or reset reviewed data');
  assert(oldFingerprint()===before,'Enrichment changed existing account/game data');
  sql("update public.daily_entities set fame=null,fame_components='{}',model_version=null where id='620';update public.daily_entity_filters set association=null,association_method=null,reviewed_at=null,override=null,evidence=evidence-'association' where entity_id='620' and filter_id='continent-europa';");
  run('node',['scripts/daily/compute-associations.mjs','--write','--target=local']);
  assert(sql("select count(*) from public.daily_entity_filters where association_method='objective'")==='678','Objective association count differs');
  assert(sql("select count(*) from public.daily_entity_filters where association is not null and not matches")==='0','An association changed validity');
  assert(oldFingerprint()===before,'Association import changed account/game data');
  run('node',['scripts/daily/export-enrichment-sql.mjs']);
  const exports=JSON.parse(await readFile(new URL('../../.tools/daily-enrichment-sql/index.json',import.meta.url),'utf8'));
  const applyEnrichment=async()=>{for(const file of exports.files)sql(await readFile(new URL(`../../.tools/daily-enrichment-sql/${file}`,import.meta.url),'utf8'));};
  await applyEnrichment();
  assert(sql('select count(*) from public.daily_entities where fame>0 and fame<=1')==='528','Fame not imported for every entity');
  const enriched=snapshot();await applyEnrichment();assert(snapshot()===enriched,'Repeated fame/association import changed data');
  assert(oldFingerprint()===before,'Fame import changed account/game data');
  await writeFile(new URL('../../.tools/daily-enrichment-pass.json',import.meta.url),JSON.stringify({passed_at:new Date().toISOString(),catalogue_sha256:hash(await readFile(new URL('../../data/daily/phase2/catalogue.json',import.meta.url)))},null,2));
  console.log('PASS: phase 2/3/4 contracts and local enrichment, SQL parity, idempotence, preservation and objective associations.');
}catch(error){console.error(`STOP: ${error.message}`);process.exitCode=1;}
