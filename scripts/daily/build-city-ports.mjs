import { readFile, writeFile } from 'node:fs/promises';
import { geoDistance } from 'd3';
import { digest, matchesKind } from './catalog.mjs';

const input = process.argv[2];
const checkedAt = process.argv[3];
if (!input || !/^\d{4}-\d{2}-\d{2}$/.test(checkedAt || '')) {
  throw Error('Usage: node scripts/daily/build-city-ports.mjs UNLOCODE.ttl YYYY-MM-DD');
}
const bytes = await readFile(input);
const source = 'https://unlocode.unece.org/downloads/unlocode-skos-latest.zip';
const catalogue = JSON.parse(await readFile(new URL('../../data/daily/phase2/catalogue.json', import.meta.url), 'utf8')).catalogue;
const countryCodes = new Map(catalogue.entities.map(e => [e.id, e.codes?.iso2?.toUpperCase()]));
const normalise = name => name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const byName = new Map();
for (const block of bytes.toString('utf8').split(/\r?\n\r?\n/u)) {
  const code = /^unlcd:([A-Z]{2}[A-Z0-9]{3})\s+a /mu.exec(block)?.[1];
  if (!code || !/skos:related [^\n]*\bunlcdf:1\b/u.test(block)) continue;
  const labels = [...block.matchAll(/skos:(?:pref|alt)Label "([^"\n]+)"/gu)].flatMap(m => m[1].split(' = '));
  const lat = Number(/geo:lat "([^"]+)"/u.exec(block)?.[1]);
  const lon = Number(/geo:long "([^"]+)"/u.exec(block)?.[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
  for (const label of new Set(labels)) {
    const key = code.slice(0, 2) + ':' + normalise(label);
    const ports = byName.get(key) ?? [];
    ports.push({ code, label, coordinates: [lon, lat] });
    byName.set(key, ports);
  }
}
const maxKm = 25;
const cities = {};
for (const entity of catalogue.entities.filter(e => matchesKind(e, 'city'))) {
  const coordinates = entity.attributes.coordinates?.value;
  const countryIds = entity.attributes.country_ids?.value || [];
  if (!Array.isArray(coordinates)) continue;
  const names = [...Object.values(entity.names), ...(entity.aliases?.all || [])].map(normalise);
  const ports = countryIds.flatMap(id => names.flatMap(name => byName.get(countryCodes.get(id) + ':' + name) ?? []));
  const nearest = ports.map(port => ({ ...port, km: geoDistance(coordinates, port.coordinates) * 6371 }))
    .filter(port => port.km <= maxKm).sort((a, b) => a.km - b.km || a.code.localeCompare(b.code))[0];
  if (nearest) cities[entity.id] = { locode: nearest.code, name: nearest.label, distance_km: Math.round(nearest.km * 10) / 10 };
}
if (Object.keys(cities).length < 30) throw Error('Unexpected World Port coverage. Inspect the UN/LOCODE format.');
const snapshot = {
  source, checked_at: checkedAt, sha256: digest(bytes), function_code: '1',
  definition: 'Maritime port function, matching country ISO2 and normalised city name or alias, corroborated within 25 km.',
  cities,
};
await writeFile(new URL('../../data/daily/editorial/city-ports.json', import.meta.url), JSON.stringify(snapshot, null, 2) + '\n');
console.log(Object.keys(cities).length + ' catalogue cities with matching UN/LOCODE maritime ports.');
