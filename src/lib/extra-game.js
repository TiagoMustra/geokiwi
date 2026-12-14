import { demo } from './municipal-race.js';
import { getGameStorage } from '../auth/game-storage.js';
import { islandRegions } from '../data/districts.js';
import { geoArea, geoDistance, geoContains, greatest } from 'd3';
export function capitalDistance(guess, capital) { return geoDistance(guess, capital) * 6371.0088; }
// 100 at the capital, around 82 at 100 km, and 14 at 1,000 km.
// A different country (or the sea) caps the award at 25 points.
export function capitalPoints(distance, inCountry = true) {
  const score = Math.max(0, Math.min(100, Math.round(100 * Math.exp(-Math.max(0, distance) / 500))));
  return inCountry ? score : Math.min(25, score);
}
export function scoreCapitalGuess(distance, clickedCountryId, targetId) {
  const inCountry = clickedCountryId === targetId || (clickedCountryId == null && distance <= 5);
  return { inCountry, points: capitalPoints(distance, inCountry), correct: inCountry && distance <= 100 };
}

/** Retain the queue and guesses when migrating the old 5,000-point scale. */
export function migrateCapitalGame(saved, countries, features) {
  if (saved.scoringVersion === 2) return saved;
  const byId = Object.fromEntries(countries.map(country => [country.id, country]));
  const answers = saved.answers.map(answer => {
    const country = byId[answer.id];
    if (!country || !Array.isArray(answer.guess)) return answer;
    const distance = capitalDistance(answer.guess, country.coordenadas_capital);
    const inCountry = features.some(f => f.id === country.id && geoContains(f, answer.guess)) || distance <= 5;
    return { ...answer, distance, inCountry, points: capitalPoints(distance, inCountry), correct: inCountry && distance <= 100 };
  });
  return { ...saved, answers, score: answers.reduce((sum, answer) => sum + (answer.points || 0), 0), scoringVersion: 2 };
}
function extraStorage(kind){
  return demo && (kind==='municipios' || kind==='estados') ? sessionStorage : getGameStorage();
}
export function extraKey(kind, region = 'mundo') { return `geokiwi.extra.v1:${kind}:${region}`; }
export function readExtra(kind, region = 'mundo', storage) {
  try { const value = JSON.parse((storage ?? extraStorage(kind)).getItem(extraKey(kind, region)) || 'null'); return value && Array.isArray(value.queue) && Array.isArray(value.answers) ? value : null; } catch { return null; }
}
export function writeExtra(kind, region, game, storage) {
  try { (storage ?? extraStorage(kind)).setItem(extraKey(kind, region), JSON.stringify(game)); return true; } catch { return false; }
}
export function removeExtra(kind, region, storage) { try { (storage ?? extraStorage(kind)).removeItem(extraKey(kind, region)); } catch {} }

export function readExtraRecord(kind, scope, storage) { try { return Number((storage ?? extraStorage(kind)).getItem(`geokiwi.extra.record:${kind}:${scope}`)) || 0; } catch { return 0; } }
export function saveExtraRecord(kind, scope, score, storage) { try { (storage ?? extraStorage(kind)).setItem(`geokiwi.extra.record:${kind}:${scope}`, String(Math.max(readExtraRecord(kind,scope,storage),score))); } catch {} }

/** Preserve records from before the capital map stopped showing green countries. */
export function readCapitalRecord(scope, storage) {
  return Math.max(...['sem-verde','normal','dificil'].map(setting => readExtraRecord('capitais', `${scope}:${setting}:v2`, storage)));
}

let municipalityFeatures;
export function loadMunicipalityFeatures() {
  municipalityFeatures ||= fetch('/maps/municipios.json').then(async response => {
    if (!response.ok) throw new Error('Municipality map unavailable');
    const map = await response.json();
    if (!Array.isArray(map.features) || !map.features.length) throw new Error('Invalid municipality map');
    return map.features;
  }).catch(error => {
    municipalityFeatures = undefined;
    throw error;
  });
  return municipalityFeatures;
}

// Frame the main islands using the principal polygon of each municipality.
export function largestMunicipalityPolygons(features) {
  const geometries = features.map(({ geometry }) => {
    if (geometry.type !== 'MultiPolygon' || geometry.coordinates.length < 2) return geometry;
    const polygons = geometry.coordinates.map(coordinates => ({ type: 'Polygon', coordinates }));
    return greatest(polygons, geoArea);
  });
  return { type: 'GeometryCollection', geometries };
}

function districtList(selection) {
  if (Array.isArray(selection)) return [...new Set(selection)].sort();
  return selection ? [selection] : [];
}

/** Keep the same save key for a single district as in earlier versions. */
export function extraScope(kind, region = 'mundo', includeTerritories = false, districtSelection = null, typed = false) {
  if (kind === 'capitais') return `${region}:${includeTerritories ? 'territorios' : 'paises'}`;
  if (kind === 'municipios') {
    const ids = districtList(districtSelection);
    const scope = ids.length > 1 ? `${region}:distritos:${ids.join('+')}`
      : ids.length === 1 ? `${region}:distrito:${ids[0]}` : region;
    return typed ? `${scope}:escrever` : scope;
  }
  return kind === 'estados' && typed ? `${region}:escrever` : region;
}

export function extraQueueIds(kind, features, districtSelection = null) {
  const ids = features.map(feature => String(feature.id));
  if (kind !== 'municipios') return ids;
  const selected = new Set(districtList(districtSelection).flatMap(id =>
    islandRegions.find(region => region.id === id)?.prefixes ?? [id]));
  return selected.size ? ids.filter(id => selected.has(id.slice(0, 2))) : ids;
}
