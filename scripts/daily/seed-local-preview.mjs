import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { jsonLiteral } from './export-sql.mjs';

const path = process.argv[2];
if (!path || process.argv.length !== 3) throw Error('Pass one synthetic --preview JSON file');
const preview = JSON.parse(await readFile(path, 'utf8'));
const day = preview.days?.[0];
if (preview.fixture !== true || !Array.isArray(day?.questions) || day.questions.length !== 5) {
  throw Error('Expected a synthetic preview with five questions');
}
const config = await readFile(new URL('../../supabase/config.toml', import.meta.url), 'utf8');
if (!/^project_id = "geokiwi-phase1"$/m.test(config)) throw Error('Expected the dedicated GeoKiwi local stack');
const questions = [];
const answers = {};
for (const { rarity, points_distribution, ...question } of day.questions) {
  if (!rarity?.length || Object.hasOwn(answers, question.id)) throw Error('Invalid synthetic question');
  questions.push(question);
  answers[question.id] = rarity.map(({ points, estimated_percent, ...answer }) => answer);
}

// The immutable day is seeded entirely inside the dedicated local Docker container.
// This script cannot connect to a hosted database or emit production publication SQL.
const sql = `begin;
with inserted as (
  insert into public.daily_challenges(challenge_date,questions,scoring_config,source_versions)
  values ((now() at time zone 'UTC')::date,${jsonLiteral(questions)},${jsonLiteral(preview.scoring)},'{"local_fixture":true}')
  on conflict (challenge_date) do nothing
  returning challenge_date
)
insert into public.daily_challenge_secrets(challenge_date,answers)
select challenge_date,${jsonLiteral(answers)} from inserted;
do $verify_fixture$ begin
  if not exists (select 1 from public.daily_challenges
      where challenge_date = (now() at time zone 'UTC')::date
        and source_versions @> '{"local_fixture":true}') then
    raise exception 'Today already contains a different challenge in the local stack';
  end if;
end $verify_fixture$;
commit;`;
const macDocker = '/Applications/Docker.app/Contents/Resources/bin/docker';
const docker = existsSync(macDocker) ? macDocker : 'docker';
const result = spawnSync(docker, ['exec', '-i', 'supabase_db_geokiwi-phase1', 'psql', '-U', 'postgres',
  '-d', 'postgres', '-X', '-v', 'ON_ERROR_STOP=1'], { input: sql, encoding: 'utf8' });
if (result.status !== 0) throw Error(result.stderr || result.error?.message || 'Local seed failed');
console.log('Synthetic challenge available for the current UTC day in the local stack.');
