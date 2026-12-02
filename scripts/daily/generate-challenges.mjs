import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { digest } from './catalog.mjs';
import { allRows, databaseClient, fail, loadInputs, root } from './io.mjs';
import { generateDays, pointsFor } from './generator.mjs';
import { jsonLiteral } from './export-sql.mjs';

const optionNames = ['date', 'from', 'to', 'seed', 'snapshot', 'target', 'scoring'];
const fixtureMode = () => ({
  fixture: true,
  apply(inputs) {
    // Opt-in synthetic approvals and scores for isolated QA only.
    const entities = inputs.catalogue.entities.map(entity => ({
      ...entity, fame: 0.25 + 0.75 * parseInt(digest(entity.id).slice(0, 8), 16) / 0xffffffff,
      model_version: 'synthetic-test',
    }));
    const matches = inputs.matches.map(row => ({
      ...row,
      association: row.matches ? 0.15 + 0.85 * parseInt(digest(row.entity_id + ':' + row.filter_id).slice(0, 8), 16) / 0xffffffff : null,
      association_method: row.matches ? 'manual' : null,
      reviewed_at: row.matches ? '2026-11-18' : null,
    }));
    return { entities, matches, themes: inputs.themes, allowedFilterIds: inputs.allowedFilterIds, filters: inputs.filters.map(f => ({ ...f, enabled: true })), fixture: true };
  },
});

async function readDatabase(target) {
  const client = databaseClient(['--target=' + target], { readOnly: true });
  const inputs = await loadInputs();
  const [entities, filters, matches, history] = await Promise.all([
    allRows(client, 'daily_entities', 'id,kind,names,aliases,attributes,fame,model_version'),
    allRows(client, 'daily_filters'),
    allRows(client, 'daily_entity_filters'),
    allRows(client, 'daily_challenges', 'challenge_date,questions'),
  ]);
  return { entities, filters, matches, history, themes: inputs.themes, allowedFilterIds: inputs.allowedFilterIds };
}

function publicationSql(entries, replaceFuture) {
  const challenges = entries.map(entry => entry.challenge);
  const secrets = entries.map(entry => entry.secrets);
  const guard = `
do $publish_future$ begin
  if exists (
    select 1 from jsonb_array_elements(${jsonLiteral(challenges.map(c => c.challenge_date))}) as dates(day)
    where (day #>> '{}')::date <= (clock_timestamp() at time zone 'UTC')::date
  ) then raise exception 'Publication is only allowed for future UTC dates'; end if;
end $publish_future$;
`;
  const challengeConflict = replaceFuture ? `
on conflict (challenge_date) do update set questions = excluded.questions,
  scoring_config = excluded.scoring_config, source_versions = excluded.source_versions` : '';
  const secretConflict = replaceFuture ? ' on conflict (challenge_date) do update set answers = excluded.answers' : '';
  return `begin;${guard}
insert into public.daily_challenges (challenge_date, questions, scoring_config, source_versions)
select challenge_date, questions, scoring_config, source_versions
from jsonb_to_recordset(${jsonLiteral(challenges)})
  as row(challenge_date date, questions jsonb, scoring_config jsonb, source_versions jsonb)${challengeConflict};

insert into public.daily_challenge_secrets (challenge_date, answers)
select challenge_date, answers
from jsonb_to_recordset(${jsonLiteral(secrets)}) as row(challenge_date date, answers jsonb)${secretConflict};
commit;
`;
}

try {
  const { values: options } = parseArgs({ options: {
    ...Object.fromEntries(optionNames.map(name => [name, { type: 'string' }])),
    preview: { type: 'boolean' }, fixture: { type: 'boolean' }, 'replace-future': { type: 'boolean' },
  } });
  const sources = [options.target, options.snapshot, options.fixture].filter(Boolean);
  if (sources.length !== 1) throw Error('Choose --target=local|remote, --snapshot=<file> or --fixture');
  if ((!options.date && !options.from) || (options.date && (options.from || options.to))) {
    throw Error('Use --date=YYYY-MM-DD or --from=YYYY-MM-DD [--to=YYYY-MM-DD]');
  }
  if (options.fixture && !options.preview) throw Error('--fixture requires --preview');
  const input = options.fixture ? fixtureMode().apply(await loadInputs()) :
    options.snapshot ? JSON.parse(await readFile(options.snapshot, 'utf8')) : await readDatabase(options.target);
  if (options.snapshot) input.allowedFilterIds = (await loadInputs()).allowedFilterIds;
  const dictionary = JSON.parse(await readFile(new URL('data/daily/phase2/dictionaries.json', root), 'utf8'));
  input.labels ??= Object.fromEntries(Object.entries(dictionary).map(([id, entry]) => [
    id, { en: entry.labels?.en?.value, pt: entry.labels?.pt?.value },
  ]));
  const scoring = options.scoring ? JSON.parse(await readFile(options.scoring, 'utf8')) : undefined;
  const from = options.date || options.from, to = options.to || from;
  if (!options.preview && from <= new Date().toISOString().slice(0,10)) {
    throw Error('Publication is only allowed for future UTC dates');
  }
  const result = generateDays(input, { from, to, seed: options.seed || 'geokiwi-daily-v1', scoring, history: input.history, replaceFuture: options['replace-future'] });
  const directory = new URL('.tools/daily-challenges/', root);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const filename = (input.fixture ? 'fixture-' : 'daily-') + from + '_' + to + (options['replace-future'] ? '-replace' : '');
  if (options.preview) {
    const details = result.entries.map(({ challenge, secrets, repeated_filter_ids }) => ({
      date: challenge.challenge_date, repeated_filter_ids,
      questions: challenge.questions.map(question => {
        const rarity = secrets.answers[question.id].map(answer => ({
          ...answer, estimated_percent: answer.p_est * 100, points: pointsFor(answer.p_est, challenge.scoring_config),
        })).sort((a, b) => a.p_est - b.p_est || a.entity_id.localeCompare(b.entity_id));
        const count = rarity.length;
        return { ...question, points_distribution: {
          count, min: rarity.at(-1).points, max: rarity[0].points,
          median: (rarity[Math.floor((count - 1) / 2)].points + rarity[Math.floor(count / 2)].points) / 2,
          uniform_baseline: pointsFor(1 / count, challenge.scoring_config),
        }, rarity };
      }),
    }));
    await writeFile(new URL(filename + '.preview.json', directory),
      JSON.stringify({ fixture: Boolean(input.fixture), scoring: result.entries[0].challenge.scoring_config, stats: result.stats, days: details }, null, 2),
      { mode: 0o600 });
  } else {
    if (input.fixture) throw Error('Synthetic data cannot be published');
    if (!options.target && !Array.isArray(input.history)) throw Error('Publication snapshot must include challenge history');
    await writeFile(new URL(filename + '.sql', directory), publicationSql(result.entries, options['replace-future']), { mode: 0o600, flag: options['replace-future'] ? 'w' : 'wx' });
  }
  console.log(JSON.stringify({ fixture: Boolean(input.fixture), ...result.stats,
    file: '.tools/daily-challenges/' + filename + (options.preview ? '.preview.json' : '.sql') }, null, 2));
} catch (error) {
  fail(error);
}
