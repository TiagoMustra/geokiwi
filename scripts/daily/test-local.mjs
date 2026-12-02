import { spawnSync } from 'node:child_process';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { exportSql } from './export-sql.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const env={...process.env,DAILY_PHASE:'1',PATH:`/Applications/Docker.app/Contents/Resources/bin:${process.env.PATH}`};
const container='supabase_db_geokiwi-phase1';
function run(command,args,input) {
  const r=spawnSync(command,args,{cwd:root,env,input,encoding:'utf8',maxBuffer:32*1024*1024});
  if(r.error||r.status!==0)throw Error(`${command} ${args.join(' ')} failed:\n${(r.stderr||r.stdout||r.error?.message||'Inspect the local Supabase logs.').replace(/eyJ[A-Za-z0-9_.-]+/g,'<redacted JWT>').replace(/sb_secret_[A-Za-z0-9_-]+/g,'<redacted secret>')}`);
  return r.stdout;
}
const cli=args=>run('pnpm',['exec','supabase',...args]);
const sql=query=>run('docker',['exec','-i',container,'psql','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1','-X','-A','-t','-q'],query).trim();
const hash=value=>createHash('sha256').update(value).digest('hex');
const oldTables="('profiles','game_progress','daily_completions')";
function existingFingerprint() {
  return hash(sql(`select jsonb_build_object(
    'columns',(select jsonb_agg(to_jsonb(c) order by c.table_name,c.ordinal_position) from information_schema.columns c where table_schema='public' and table_name in ${oldTables}),
    'policies',(select jsonb_agg(to_jsonb(p) order by p.tablename,p.policyname) from pg_policies p where schemaname='public' and tablename in ${oldTables}),
    'grants',(select jsonb_agg(to_jsonb(g) order by g.table_name,g.grantee,g.privilege_type) from information_schema.table_privileges g where table_schema='public' and table_name in ${oldTables}),
    'constraints',(select jsonb_agg(jsonb_build_array(c.conname,pg_get_constraintdef(c.oid)) order by c.conname) from pg_constraint c join pg_class t on t.oid=c.conrelid join pg_namespace n on n.oid=t.relnamespace where n.nspname='public' and t.relname in ${oldTables}),
    'indexes',(select jsonb_agg(to_jsonb(i) order by i.indexname) from pg_indexes i where i.schemaname='public' and i.tablename in ${oldTables}),
    'rls',(select jsonb_agg(jsonb_build_array(t.relname,t.relrowsecurity,t.relforcerowsecurity) order by t.relname) from pg_class t join pg_namespace n on n.oid=t.relnamespace where n.nspname='public' and t.relname in ${oldTables}),
    'functions',(select jsonb_agg(pg_get_functiondef(p.oid) order by p.proname) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('save_game_progress','get_my_daily_streak')),
    'profiles',(select jsonb_agg(to_jsonb(t) order by id) from public.profiles t),
    'progress',(select jsonb_agg(to_jsonb(t) order by user_id) from public.game_progress t),
    'completions',(select jsonb_agg(to_jsonb(t) order by user_id,challenge_date) from public.daily_completions t)
  );`));
}
function assert(condition,message){if(!condition)throw Error(message);}

try {
  const config=await readFile(new URL('../../supabase/config.toml',import.meta.url),'utf8');
  assert(config.includes('project_id = "geokiwi-phase1"'),'Refusing to reset a different local project');
  console.log('1/8 Starting isolated LOCAL Supabase (no remote commands).');
  cli(['start']);
  console.log('2/8 Resetting LOCAL database to the existing account migrations.');
  cli(['db','reset','--version','202611120001','--no-seed','--yes']);
  sql(`insert into auth.users(id,email) values('94444444-4444-4444-8444-444444444444','daily-baseline@example.invalid');
    insert into public.profiles(id,display_name) values('94444444-4444-4444-8444-444444444444','Baseline');
    insert into public.game_progress(user_id,snapshot) values('94444444-4444-4444-8444-444444444444','{"qa":"preserve"}');
    insert into public.daily_completions(user_id) values('94444444-4444-4444-8444-444444444444');`);
  const before=existingFingerprint();
  console.log('3/8 Applying the additive daily migration locally.');
  cli(['migration','up']);
  assert(existingFingerprint()===before,'Existing table definitions, grants, policies, functions or rows changed');
  console.log('4/8 Checking RLS, constraints, freezing and existing account behaviour.');
  for(const filename of ['daily_catalog.sql','access.sql','profile_daily.sql']) {
    sql(await readFile(new URL(`../../supabase/tests/${filename}`,import.meta.url),'utf8'));
    console.log(`PASS ${filename}`);
  }
  assert(existingFingerprint()===before,'Existing data changed during rollback-only tests');
  console.log('5/8 Running offline catalogue/filter unit tests.');
  const unitOutput=run('node',['--test','tests/daily-catalog.test.js']);
  console.log(unitOutput);

  // CLI output contains LOCAL keys: save only to a gitignored file, never print it.
  const status=cli(['status','--output','env']);
  const vars=Object.fromEntries(status.split('\n').filter(l=>/^[A-Z_]+=/.test(l)).map(l=>{const at=l.indexOf('=');return [l.slice(0,at),l.slice(at+1).replace(/^"|"$/g,'')];}));
  const apiUrl=vars.API_URL||vars.SUPABASE_URL;
  const serviceKey=vars.SERVICE_ROLE_KEY||vars.SECRET_KEY||vars.SUPABASE_SECRET_KEY;
  assert(apiUrl&&serviceKey,'Local Supabase did not return the API URL/service role key');
  const waitForSchema = async () => {
    sql("notify pgrst, 'reload schema';");
    const deadline=Date.now()+15000;
    while(Date.now()<deadline) {
      const response=await fetch(`${apiUrl}/rest/v1/daily_entities?select=id&limit=0`,{headers:{apikey:serviceKey,Authorization:`Bearer ${serviceKey}`}});
      if(response.ok)return;
      const error=await response.json();
      if(!['PGRST205','PGRST002'].includes(error.code))throw Error(`Schema readiness failed: ${error.message}`);
      await new Promise(resolve=>setTimeout(resolve,250));
    }
    throw Error('PostgREST schema did not reload within 15 seconds');
  };
  await writeFile(new URL('../../.env.daily.local',import.meta.url),`DAILY_SUPABASE_URL=${apiUrl}\nSUPABASE_SERVICE_ROLE_KEY=${serviceKey}\n`,{mode:0o600});
  const imports=()=>{
    for(const script of ['import-entities','import-filters','compute-matches'])run('node',[`scripts/daily/${script}.mjs`,'--write','--target=local']);
  };
  console.log('6/8 Importing fixed snapshots and 52 disabled filters through LOCAL REST.');
  imports();
  assert(sql("select count(*) from public.daily_entities where kind='country'")==='197','Wrong country count');
  assert(sql("select count(*) from public.daily_entities where kind='territory'")==='35','Wrong territory count');
  assert(sql('select count(*) from public.daily_filters where enabled')==='0','A filter was activated');
  sql(`update public.daily_entity_filters set override='{"value":true,"reason":"Local idempotence test"}' where entity_id='620' and filter_id='landlocked';`);
  const dailyFingerprint=()=>hash(sql("select jsonb_build_object('entities',(select jsonb_agg(to_jsonb(e) order by id) from public.daily_entities e),'filters',(select jsonb_agg(to_jsonb(f) order by id) from public.daily_filters f),'matches',(select jsonb_agg(to_jsonb(m) order by entity_id,filter_id) from public.daily_entity_filters m));"));
  const first=dailyFingerprint();
  console.log('7/8 Repeating imports; verifying idempotence and preservation of overrides.');
  imports();
  assert(dailyFingerprint()===first,'Repeated import changed data or an override');
  // The SQL integration adapter must produce exactly the same data as Node/REST.
  for(const file of await exportSql({phase:'1'}))sql(await readFile(new URL(`../../.tools/daily-sql/${file}`,import.meta.url),'utf8'));
  assert(dailyFingerprint()===first,'SQL adapter disagrees with the offline evaluator/REST import or lost an override');
  assert(existingFingerprint()===before,'Imports touched an existing account/game table');
  sql("update public.daily_entity_filters set override=null where entity_id='620' and filter_id='landlocked';");
  run('node',['scripts/daily/compute-matches.mjs','--write','--target=local']);
  console.log('8/8 Testing the MANUAL rollback and re-application on LOCAL only.');
  sql(await readFile(new URL('../../supabase/rollbacks/202611180001_daily_catalog.sql',import.meta.url),'utf8'));
  assert(existingFingerprint()===before,'Rollback touched an existing table');
  sql(await readFile(new URL('../../supabase/migrations/202611180001_daily_catalog.sql',import.meta.url),'utf8'));
  await waitForSchema();
  imports();
  assert(existingFingerprint()===before,'Re-application touched an existing table');
  await mkdir(new URL('../../.tools/',import.meta.url),{recursive:true});
  const migration=await readFile(new URL('../../supabase/migrations/202611180001_daily_catalog.sql',import.meta.url));
  await writeFile(new URL('../../.tools/daily-local-pass.json',import.meta.url),JSON.stringify({passed_at:new Date().toISOString(),migration_sha256:hash(migration),existing_fingerprint:before},null,2));
  console.log('PASS: local Supabase, RLS, CHECKs, freezing, baseline preservation, import idempotence, overrides and rollback. Remote not changed.');
} catch(error) {
  // Fail closed: no retry, repair, remote migration or remote import follows.
  console.error(`STOP: ${error.message}`);
  process.exitCode=1;
}
