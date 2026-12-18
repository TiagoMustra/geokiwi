import { feature, mergeArcs } from 'topojson-client';
import { cleanFlatFeatures } from './geometry.js';

// Natural Earth cuts Baikonur out of Kazakhstan. Dissolve their shared edge
// before projecting so it never renders as a circular internal border.
function countryShapes(topology) {
  const { countries } = topology.objects;
  const kazakhstan = countries.geometries.find(g => g.id === '398');
  const baikonur = countries.geometries.find(g => g.properties?.name === 'Baikonur');
  if (!kazakhstan || !baikonur) return countries;
  const combined = { ...kazakhstan, ...mergeArcs(topology, [kazakhstan, baikonur]) };
  return {
    ...countries,
    geometries: countries.geometries.filter(g => g !== baikonur).map(g => g === kazakhstan ? combined : g),
  };
}

let detailPromise;
/** Reuse the local high-detail file across questions and view switches. No map
 * API, tile provider, names or third-party requests are needed during play. */
export function loadDetailedWorld(fallbackFeatures = []) {
  detailPromise ||= fetch('/maps/countries-10m.json').then(async response => {
    if (!response.ok) throw new Error('Detailed map unavailable');
    const topology = await response.json();
    if (!topology?.objects?.countries || !Array.isArray(topology.arcs)) throw new Error('Invalid map');
    return cleanFlatFeatures(feature(topology, countryShapes(topology)).features, fallbackFeatures).map((country, index) => ({
      ...country, id: country.id ? String(country.id).padStart(3, '0') : `unmapped-detail-${index}`, key: `detail-${index}`,
    }));
  }).catch(error => { detailPromise = null; throw error; });
  return detailPromise;
}
