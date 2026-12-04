import { readFile } from 'node:fs/promises';
import { parse } from 'yaml';
import { matchesKind } from './catalog.mjs';

const asset = path => new URL('../../' + path, import.meta.url);
const readJson = async path => JSON.parse(await readFile(asset(path), 'utf8'));
const readYaml = async path => parse(await readFile(asset(path), 'utf8'));

export async function loadEditorialPolicy() {
  return readYaml('data/curated/daily-scope.yaml');
}

export async function addEditorialFacts(entities) {
  const [indicators, hosts, territories, ports, islands] = await Promise.all([
    readJson('data/daily/editorial/country-indicators-2023.json'),
    readYaml('data/curated/daily-sports-hosts.yaml'),
    readYaml('data/curated/daily-territories.yaml'),
    readJson('data/daily/editorial/city-ports.json'),
    readYaml('data/curated/daily-island-countries.yaml'),
  ]);
  const islandCodes = new Set(Object.values(islands.iso3_by_region).flat());
  const sovereign = new Set(entities.filter(entity => entity.kind === 'country').map(entity => entity.id));
  const codes = new Set(entities.filter(entity => entity.kind === 'country').map(worldBankCode));
  const densities = Object.entries(indicators.values.population_density).filter(([code]) => codes.has(code))
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b));
  const densityRank = new Map(densities.map(([code], index) => [code, {
    top: index < 20,
    bottom: index >= densities.length - 20,
  }]));

  function worldBankCode(entity) {
    return entity.codes?.iso3 || (entity.codes?.local_iso2 === 'xk' ? 'XKX' : undefined);
  }
  function attach(entity, key, value, provenance) {
    if (value == null) return;
    entity.attributes[key] = { value, status: 'snapshot' };
    entity.provenance.attributes[key] = provenance;
  }

  for (const entity of entities) {
    if (matchesKind(entity, 'city')) {
      const port = ports.cities[entity.id];
      if (port) attach(entity, 'port_city', true, {
        url: ports.source, sha256: ports.sha256, checked_at: ports.checked_at,
        function_code: ports.function_code, ...port,
      });
      const capitals = entity.attributes.capital_of;
      if (Array.isArray(capitals?.value)) {
        attach(entity, 'capital_country_ids', capitals.value.filter(id => sovereign.has(id)),
          entity.provenance.attributes.capital_of);
      }
    }
    if (entity.kind === 'territory') {
      const group = territories.administrators.find(group => group.territories.includes(entity.codes?.iso3));
      if (group) {
        attach(entity, 'administrator_iso3', group.iso3, { sources: group.sources, checked_at: territories.checked_at });
        attach(entity, 'island', group.insular?.includes(entity.codes?.iso3) ? true : null,
          { sources: group.sources, checked_at: territories.checked_at });
      }
    }
    if (entity.kind !== 'country') continue;
    const code = worldBankCode(entity);
    if (islandCodes.has(code)) attach(entity, 'island_country', true, { sources: islands.sources, checked_at: islands.checked_at });
    for (const [key, values] of Object.entries(indicators.values)) {
      const source = key === 'hdi' ? indicators.sources.undp : indicators.sources.world_bank;
      attach(entity, key, values[code], { url: source.url, sha256: source.sha256, year: indicators.year, retrieved_at: indicators.retrieved_at });
    }
    attach(entity, 'density_rank', densityRank.get(code), {
      ...entity.provenance.attributes.population_density, scope: 'GeoKiwi countries with World Bank data',
      coverage: densities.length,
    });
    const currencies = entity.attributes.currency_qids;
    if (Array.isArray(currencies?.value)) {
      const cfa = currencies.value.some(qid => ['Q861690', 'Q847739'].includes(qid));
      attach(entity, 'currency_groups', cfa ? ['cfa-franc'] : [], entity.provenance.attributes.currency_qids);
    }
    const sport = Object.entries(hosts.facts).filter(([, fact]) => fact.iso3.includes(entity.codes?.iso3));
    if (sport.length) {
      attach(entity, 'sport_facts', Object.fromEntries(sport.map(([key]) => [key, true])),
        { checked_at: hosts.checked_at, sources: sport.flatMap(([, fact]) => fact.sources) });
    }
  }
}
