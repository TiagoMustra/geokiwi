import { createHash } from 'node:crypto';

export const digest = value => createHash('sha256').update(value).digest('hex');
export const letters = value => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z]/g, '');
const sides = { Q13196750: 'left', Q14565199: 'right' };
const qid = uri => uri?.match(/\/(Q[1-9][0-9]*)$/)?.[1] || null;
const fact = (value, status = 'source_reported') => ({ value, status });

export function buildEntities(countries, rawCountries, driving, manifest, catalogChecksum) {
  if (countries.length !== 232 || countries.filter(c => c.isCountry).length !== 197) throw Error('Unexpected existing catalogue: expected 197 countries + 35 territories');
  const byCode = new Map(countries.map(c => [c.iso3, c]));
  const rawByCode = new Map(rawCountries.map(c => [c.cca3, c]));
  const driveByIso = Map.groupBy(driving.results.bindings, row => row.iso2.value.toLowerCase());
  const conflicts = [], unresolved = [], missing = [];
  const entities = countries.map(country => {
    const source = rawByCode.get(country.iso3);
    if (!source || source.cca2.toLowerCase() !== country.iso2) throw Error(`Unmatched source identity: ${country.id}`);
    const observations = driveByIso.get(country.iso2) || [];
    const driveSides = [...new Set(observations.map(row => sides[qid(row.side.value)]).filter(Boolean))];
    const driveQids = [...new Set(observations.map(row => qid(row.item.value)).filter(Boolean))];
    const drivingKnown = driveSides.length === 1 && driveQids.length === 1;
    if (driveSides.length > 1 || driveQids.length > 1) conflicts.push({ id: country.id, attribute: 'driving_side', observations });

    let borders = fact(null, 'missing');
    if (Array.isArray(source.borders)) {
      const neighbours = source.borders.map(code => {
        const neighbour = byCode.get(code);
        const entry = { code, entity_id: neighbour?.id || null, kind: neighbour ? (neighbour.isCountry ? 'country' : 'territory') : null, country_of_catalog: neighbour?.isCountry === true };
        if (!neighbour) unresolved.push({ entity_id: country.id, source_code: country.iso3, neighbour_code: code });
        return entry;
      });
      borders = { ...fact(neighbours), country_neighbor_ids: [...new Set(neighbours.filter(n => n.country_of_catalog).map(n => n.entity_id))] };
      borders.country_neighbor_count = borders.country_neighbor_ids.length;
    }
    const languagesKnown = source.languages && Object.keys(source.languages).length > 0;
    const currenciesKnown = source.currencies && Object.keys(source.currencies).length > 0;
    const attributes = {
      continent: fact(country.continente, 'existing_catalogue'),
      capital: fact({ name: country.capital, coordinates: country.coordenadas_capital, accepted: country.capitais_aceitas }, 'existing_catalogue'),
      coordinates: fact(country.coordenadas_centro, 'existing_catalogue'),
      flag_url: fact(country.bandeira_url, 'existing_catalogue'),
      borders,
      area_km2: fact(Number.isFinite(source.area) && source.area > 0 ? source.area : null, Number.isFinite(source.area) && source.area > 0 ? 'definition_to_review' : 'missing'),
      languages: { ...fact(languagesKnown ? source.languages : null, 'pending_review'), raw_value: source.languages ?? null },
      currencies: { ...fact(currenciesKnown ? source.currencies : null, currenciesKnown ? 'source_reported' : 'missing'), raw_value: source.currencies ?? null },
      landlocked: fact(typeof source.landlocked === 'boolean' ? source.landlocked : null, typeof source.landlocked === 'boolean' ? 'source_reported' : 'missing'),
      driving_side: fact(drivingKnown ? driveSides[0] : null, drivingKnown ? 'wikidata_unambiguous' : observations.length ? 'conflict' : 'missing'),
    };
    for (const [attribute, item] of Object.entries(attributes)) if (item.value === null) missing.push({ id: country.id, attribute });
    // Editorial checks are explicit flags, not silent changes to source languages.
    if (country.iso3 === 'AUT' && source.languages?.bar) conflicts.push({ id: country.id, attribute: 'languages', reason: 'Source lists bar; review the national official-language definition.' });
    const original = { source: 'src/data/countries.json', sha256: catalogChecksum };
    const mledoze = { source: 'mledoze', url: manifest.mledoze.url, sha256: manifest.mledoze.sha256, retrieved_at: manifest.mledoze.retrieved_at };
    const driver = { source: 'wikidata', property: 'P1622', sha256: manifest.driving.sha256, retrieved_at: manifest.driving.retrieved_at, statements: observations.map(row => row.statement.value), curated: false };
    return {
      id: country.id, kind: country.isCountry ? 'country' : 'territory',
      legacy_catalog: 'countries.json', legacy_id: country.id,
      wikidata_qid: driveQids.length === 1 ? driveQids[0] : null,
      names: { pt: country.nome_pt, en: country.nome_en },
      aliases: { all: [...country.aliases], capitals: [...country.capitais_aceitas] },
      codes: country.iso3 === 'UNK'
        ? { local_iso2: country.iso2, local_iso3: country.iso3, source_cca2: source.cca2, source_cca3: source.cca3 }
        : { iso2: country.iso2, iso3: country.iso3 },
      attributes,
      provenance: { catalogue: original, attributes: Object.fromEntries(Object.keys(attributes).map(key => [key, key === 'driving_side' ? driver : ['continent','capital','coordinates','flag_url'].includes(key) ? original : mledoze])) },
      checked_at: manifest.mledoze.retrieved_at,
      fame: null, fame_components: {}, model_version: null,
    };
  });
  if (new Set(entities.map(e => e.id)).size !== 232) throw Error('Duplicate catalogue IDs');
  return { entities, conflicts, unresolved, missing };
}

const operations = new Set(['name_length','name_length_min','border_neighbor','name_starts_with','name_ends_with','name_contains','name_multiple_words','landlocked','border_count','continent','area_km2','attribute_boolean','attribute_contains','attribute_number','attribute_nonempty']);
const attributes = new Set(['organisations','former_colonies','official_languages','currency_qids','driving_side','renamed','enclave','exclave','geography','capital_of','population','altitude_m','coastal','largest_city','flag_colors','flag_symbols','flag_color_count','administrator_iso3','country_ids','historical_capital_of',
  'island','island_country','ocean_coasts','port_city','government_type','english_not_official','currency_groups',
  'average_elevation_m','urban_percent','life_expectancy_years','hdi','gdp_per_capita_usd','density_rank',
  'social_facts','sport_facts','olympic_medals','capital_country_ids']);
export function validateFilters(document) {
  if (document.schema_version !== 1 || !Array.isArray(document.filters) || !document.themes) throw Error('Invalid YAML catalogue');
  const ids = new Set();
  return document.filters.map(filter => {
    if (!/^[a-z0-9][a-z0-9-]+$/.test(filter.id) || ids.has(filter.id)) throw Error(`Invalid/duplicate filter ID: ${filter.id}`);
    ids.add(filter.id);
    if (!document.themes[filter.theme_id] || !Number.isInteger(document.themes[filter.theme_id].min_answers) || document.themes[filter.theme_id].min_answers < 1) throw Error(`Invalid theme: ${filter.theme_id}`);
    const d = filter.definition;
    if (filter.enabled !== false || !['country','territory','city'].includes(filter.answer_kind) || !operations.has(d?.type)) throw Error(`Unsupported/activated catalogue filter: ${filter.id}`);
    if(d.type.startsWith('attribute_')&&!attributes.has(d.attribute))throw Error(`Unsupported attribute: ${filter.id}`);
    if(d.type==='attribute_boolean'&&typeof d.value!=='boolean')throw Error(`Invalid boolean criterion: ${filter.id}`);
    if(d.type==='attribute_contains'&&(typeof d.value!=='string'||!d.value.trim()))throw Error(`Invalid membership criterion: ${filter.id}`);
    if(d.key!==undefined&&(typeof d.key!=='string'||!/^[a-zA-Z0-9_-]+$/.test(d.key)||['__proto__','constructor','prototype'].includes(d.key)))throw Error(`Invalid attribute key: ${filter.id}`);
    if(d.scope?.region&&!['africa','asia','europa','americas','oceania'].includes(d.scope.region))throw Error(`Invalid region scope: ${filter.id}`);
    if(filter.answer_kind==='city'&&!d.scope?.region&&!d.scope?.country_id)throw Error(`City filter needs region/country scope: ${filter.id}`);
    if (d.type.startsWith('name_') && !['pt','en'].includes(d.language)) throw Error(`Missing name language: ${filter.id}`);
    if (['name_starts_with','name_ends_with','name_contains'].includes(d.type) && (typeof d.value !== 'string' || !letters(d.value))) throw Error(`Invalid name criterion: ${filter.id}`);
    if (['name_length','name_length_min'].includes(d.type) && (!Number.isInteger(d.value) || d.value < 1)) throw Error(`Invalid name length: ${filter.id}`);
    if (d.type === 'border_neighbor' && (typeof d.value !== 'string' || !d.value.trim())) throw Error(`Invalid border neighbour: ${filter.id}`);
    if (d.type === 'landlocked' && typeof d.value !== 'boolean') throw Error(`Invalid landlocked criterion: ${filter.id}`);
    if (d.type === 'continent' && !['africa','asia','europa','americas','oceania'].includes(d.value)) throw Error(`Invalid continent: ${filter.id}`);
    if (['border_count','area_km2','attribute_number'].includes(d.type) && (![d.min,d.max].some(Number.isFinite) || [d.min,d.max].some(v => v !== undefined && (!Number.isFinite(v) || (d.attribute!=='altitude_m'&&v < 0))) || (d.min !== undefined && d.max !== undefined && d.min > d.max))) throw Error(`Invalid numeric bounds: ${filter.id}`);
    return { id: filter.id, theme_id: filter.theme_id, family: filter.family, answer_kind: filter.answer_kind, definition: d, enabled: false };
  });
}

export function evaluate(entity, filter) {
  if (!matchesKind(entity,filter.answer_kind)) return null;
  const d = filter.definition;
  if(d.scope?.region&&entity.attributes.continent?.value!==d.scope.region)return null;
  if(d.scope?.country_id&&!entity.attributes.country_ids?.value?.includes(d.scope.country_id))return null;
  if(d.scope?.capital_only&&!entity.attributes.capital_country_ids?.value?.length)return null;
  if(d.type.startsWith('attribute_')) {
    let value=entity.attributes[d.attribute]?.value;
    if(d.key!==undefined)value=value?.[d.key];
    if(value==null)return null;
    if(d.type==='attribute_boolean')return typeof value === 'boolean' ? value === d.value : null;
    if(d.type==='attribute_nonempty')return Array.isArray(value)?value.length>0:null;
    if(d.type==='attribute_contains')return Array.isArray(value)?value.includes(d.value):typeof value==='string'?value===d.value:null;
    if(!Number.isFinite(value))return null;
    return (d.min===undefined||(d.min_inclusive===false?value>d.min:value>=d.min))&&(d.max===undefined||(d.max_inclusive===false?value<d.max:value<=d.max));
  }
  if (d.type.startsWith('name_')) {
    const name = entity.names[d.language];
    if (typeof name !== 'string' || !name.trim()) return null;
    const value = letters(name);
    if (d.type === 'name_length') return value.length === d.value;
    if (d.type === 'name_length_min') return value.length >= d.value;
    if (d.type === 'name_starts_with') return value.startsWith(letters(d.value));
    if (d.type === 'name_ends_with') return value.endsWith(letters(d.value));
    if (d.type === 'name_contains') return value.includes(letters(d.value));
    if (d.type === 'name_multiple_words') return name.trim().split(/\s+/u).length > 1;
  }
  if (d.type === 'landlocked' || d.type === 'continent') {
    const value = entity.attributes[d.type]?.value;
    return value == null ? null : value === d.value;
  }
  if (d.type === 'border_neighbor') {
    return entity.attributes.borders?.country_neighbor_ids?.includes(d.value) ?? null;
  }
  const value = d.type === 'border_count'
    ? entity.attributes.borders?.country_neighbor_count
    : entity.attributes.area_km2?.value;
  if (!Number.isFinite(value)) return null;
  return (d.min === undefined || (d.min_inclusive === false ? value > d.min : value >= d.min))
    && (d.max === undefined || (d.max_inclusive === false ? value < d.max : value <= d.max));
}

export function matchesKind(entity,kind) {return entity.kind===kind||entity.attributes.roles?.value?.includes(kind)===true;}

export function buildMatches(entities, filters, checkedAt) {
  return filters.flatMap(filter => entities.flatMap(entity => {
    const matches = evaluate(entity, filter);
    // Missing inputs are not silently turned into a negative match.
    if (matches === null) return [];
    const attribute = filter.definition.type.startsWith('name_') ? null : filter.definition.type.startsWith('attribute_') ? filter.definition.attribute : ['border_count','border_neighbor'].includes(filter.definition.type) ? 'borders' : filter.definition.type;
    return [{ entity_id: entity.id, filter_id: filter.id, matches,
      evidence: { evaluator: 'daily-phase1-v1', definition: filter.definition, source: attribute ? entity.provenance.attributes[attribute] : entity.provenance.catalogue },
      checked_at: entity.checked_at || checkedAt, association: null, association_method: null, reviewed_at: null }];
  }));
}

export function effectiveMatch(row) { return row.override?.value ?? row.matches; }

export function makeReport(catalogue, filters, matches, themes) {
  const { entities, conflicts, unresolved, missing } = catalogue;
  const coverage = Object.fromEntries(['borders','area_km2','languages','currencies','landlocked','driving_side'].map(attribute => [attribute,
    Object.fromEntries(['country','territory'].map(kind => {
      const group = entities.filter(e => e.kind === kind);
      return [kind, { known: group.filter(e => e.attributes[attribute]?.value != null).length, total: group.length }];
    }))]));
  return { kinds: Object.fromEntries(['country','territory'].map(kind => [kind, entities.filter(e => e.kind === kind).length])), coverage, conflicts, unresolved_references: unresolved, missing,
    languages_pending_review: entities.filter(e => e.attributes.languages?.status === 'pending_review').map(e => ({ id: e.id, name: e.names.en })),
    filters: filters.map(filter => { const rows = matches.filter(m => m.filter_id === filter.id); const count = rows.filter(effectiveMatch).length;
      return { id: filter.id, enabled: filter.enabled, evaluated: rows.length, matches: rows.filter(r => r.matches).length, effective_matches: count, overrides: rows.filter(r => r.override != null).length, min_answers: themes[filter.theme_id].min_answers, meets_minimum: count >= themes[filter.theme_id].min_answers }; }),
  };
}
