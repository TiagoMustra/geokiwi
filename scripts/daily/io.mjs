import { addEditorialFacts, loadEditorialPolicy } from './editorial-data.mjs';
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { createClient } from '@supabase/supabase-js';
import { digest, buildEntities, validateFilters, buildMatches, makeReport } from './catalog.mjs';

export const root = new URL('../../', import.meta.url);
export const canonical = value => JSON.stringify(value, (_, v) => v && !Array.isArray(v) && typeof v === 'object' ? Object.fromEntries(Object.entries(v).sort(([a],[b]) => a.localeCompare(b))) : v);
export async function loadInputs({phase=process.env.DAILY_PHASE||'2'}={}) {
  const directory = new URL('data/daily/snapshots/', root);
  const manifest = JSON.parse(await readFile(new URL('manifest.json', directory), 'utf8'));
  const source = {};
  for (const key of ['mledoze','driving']) {
    if (!/^[a-z0-9-]+\.json$/.test(manifest[key].file)) throw Error('Invalid snapshot filename');
    const bytes = await readFile(new URL(manifest[key].file, directory));
    if (digest(bytes) !== manifest[key].sha256) throw Error(`Snapshot checksum mismatch: ${key}`);
    source[key] = JSON.parse(bytes);
  }
  const countryBytes = await readFile(new URL('src/data/countries.json', root));
  let catalogue = buildEntities(JSON.parse(countryBytes), source.mledoze, source.driving, manifest, digest(countryBytes));
  if(phase!=='1')try {
    const compiled=JSON.parse(await readFile(new URL('data/daily/phase2/catalogue.json',root),'utf8'));
    for(const [path,checksum] of Object.entries(compiled.inputs))if(digest(await readFile(new URL(path,root)))!==checksum)throw Error(`Phase-2 catalogue is stale: ${path}; run daily:build:phase2`);
    catalogue=compiled.catalogue;
  }catch(error){if(error.code!=='ENOENT')throw error;}
  if (phase !== '1') await addEditorialFacts(catalogue.entities);
  const yamlNames = (await readdir(new URL('filters/', root))).filter(f => f.endsWith('.yaml')&&(phase!=='1'||f==='countries.yaml')).sort();
  let filters = [], themes = {};
  const editorialFilters = [];
  for (const name of yamlNames) {
    const document = parse(await readFile(new URL(`filters/${name}`, root), 'utf8'), { uniqueKeys: true });
    const parsed = validateFilters(document);
    filters.push(...parsed);
    if (name === 'daily-editorial.yaml') editorialFilters.push(...parsed);
    for (const [key,value] of Object.entries(document.themes)) {
      if (themes[key] && canonical(themes[key]) !== canonical(value)) throw Error(`Conflicting theme: ${key}`);
      themes[key] = value;
    }
  }
  if (!filters.length || new Set(filters.map(f => f.id)).size !== filters.length) throw Error('Empty/duplicate filter catalogue');
  const matches = buildMatches(catalogue.entities, filters, manifest.mledoze.retrieved_at);
  const editorial = phase === '1' ? null : await loadEditorialPolicy();
  const allowedFilterIds = editorial ? [
    ...editorial.retain,
    ...editorialFilters.filter(filter => !editorial.pending_filter_ids.includes(filter.id)).map(filter => filter.id),
  ].sort() : [];
  if (editorial && allowedFilterIds.some(id => !filters.some(filter => filter.id === id))) throw Error('Unknown filter in the Daily allowlist');
  return { catalogue, filters, themes, matches, manifest, editorial, allowedFilterIds };
}

export function databaseClient(args = process.argv.slice(2), { readOnly = false } = {}) {
  if (!readOnly && !args.includes('--write')) throw Error('Writing requires --write');
  const target = args.find(a => a.startsWith('--target='))?.split('=')[1];
  if (!['local','remote'].includes(target)) throw Error('Specify --target=local or --target=remote');
  const filename = args.find(a => a.startsWith('--env='))?.slice(6) || `.env.daily.${target}`;
  try { process.loadEnvFile(fileURLToPath(new URL(filename, root))); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  const url = process.env.DAILY_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw Error('Missing DAILY_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY in the ignored local env file');
  const host = new URL(url).hostname;
  if (target === 'local' && !['localhost','127.0.0.1','[::1]'].includes(host)) throw Error('Refusing non-local target');
  if (target === 'remote' && host !== 'ngoldetzdfrbrsqpcwdv.supabase.co') throw Error('Refusing an unexpected remote project');
  const payload = key.startsWith('eyJ') ? JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()) : null;
  if (!key.startsWith('sb_secret_') && payload?.role !== 'service_role') throw Error('An actual service_role/secret key is required; publishable keys cannot import');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}

export async function allRows(client, table, columns = '*') {
  const rows = [];
  for (let offset = 0; ; offset += 1000) {
    let query = client.from(table).select(columns).order(table === 'daily_entity_filters' ? 'entity_id' : table === 'daily_challenges' ? 'challenge_date' : 'id');
    if (table === 'daily_entity_filters') query = query.order('filter_id');
    const { data, error } = await query.range(offset, offset + 999);
    if (error) throw Error(`${table}: ${error.message}`);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

export async function upsertBatches(client, table, rows, onConflict) {
  for (let offset = 0; offset < rows.length; offset += 100) {
    const { error } = await client.from(table).upsert(rows.slice(offset, offset + 100), { onConflict, defaultToNull: false });
    if (error) throw Error(`${table}: ${error.message}`);
  }
}

export async function writeReport(inputs, matches = inputs.matches, filters = inputs.filters) {
  const report = makeReport(inputs.catalogue, filters, matches, inputs.themes);
  report.snapshots = inputs.manifest;
  await mkdir(new URL('reports/', root), { recursive: true });
  await writeFile(new URL('reports/daily-phase1.json', root), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
  return report;
}

export function fail(error) {
  // Do not dump SDK clients, environment variables, fetch headers or credentials.
  console.error(error.message);
  process.exitCode = 1;
}
