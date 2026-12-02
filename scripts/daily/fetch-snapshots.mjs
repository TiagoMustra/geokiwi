import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

// Maintenance only. Importers never fetch or silently refresh their inputs.
const directory = new URL('../../data/daily/snapshots/', import.meta.url);
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
async function download(url, accept = 'application/json') {
  const response = await fetch(url, { headers: { Accept: accept, 'User-Agent': 'GeoKiwi/1.0 (offline geography catalogue)' }, signal: AbortSignal.timeout(90000) });
  if (!response.ok) throw Error(`Snapshot download failed: HTTP ${response.status} from ${new URL(url).hostname}`);
  return Buffer.from(await response.arrayBuffer());
}
await mkdir(directory, { recursive: true });
const commits = JSON.parse(await download('https://api.github.com/repos/mledoze/countries/commits?path=countries.json&per_page=1'));
const commit = commits[0]?.sha;
if (!/^[a-f0-9]{40}$/.test(commit || '')) throw Error('Missing immutable Mledoze revision');
const mledozeUrl = `https://raw.githubusercontent.com/mledoze/countries/${commit}/countries.json`;
const mledoze = await download(mledozeUrl);
if (!Array.isArray(JSON.parse(mledoze))) throw Error('Invalid Mledoze snapshot');
const query = `SELECT ?item ?iso2 ?side ?statement WHERE {
  { ?item wdt:P297 ?iso2. } UNION { BIND(wd:Q1246 AS ?item) BIND("XK" AS ?iso2) }
  ?item p:P1622 ?statement.
  ?statement ps:P1622 ?side; wikibase:rank ?rank.
  VALUES ?side { wd:Q13196750 wd:Q14565199 }
  FILTER(?rank != wikibase:DeprecatedRank)
  FILTER NOT EXISTS { ?statement pq:P582 ?end. FILTER(?end <= NOW()) }
  FILTER NOT EXISTS { ?statement pq:P580 ?start. FILTER(?start > NOW()) }
}`;
const wikidataUrl = `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`;
const driving = await download(wikidataUrl, 'application/sparql-results+json');
if (!Array.isArray(JSON.parse(driving).results?.bindings)) throw Error('Invalid driving-side snapshot');
const retrievedAt = new Date().toISOString();
const manifest = {
  schemaVersion: 1,
  mledoze: { file: 'mledoze-countries.json', url: mledozeUrl, commit, sha256: sha256(mledoze), retrieved_at: retrievedAt, license: 'ODbL-1.0' },
  driving: { file: 'wikidata-driving.json', url: 'https://query.wikidata.org/sparql', query, sha256: sha256(driving), retrieved_at: retrievedAt, property: 'P1622', license: 'CC0-1.0', curated: false },
};
await writeFile(new URL('mledoze-countries.json', directory), mledoze);
await writeFile(new URL('wikidata-driving.json', directory), driving);
await writeFile(new URL('manifest.json', directory), JSON.stringify(manifest, null, 2) + '\n');
console.log(`Pinned source snapshots saved to ${fileURLToPath(directory)}. Review changes before importing.`);
