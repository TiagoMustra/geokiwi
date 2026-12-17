import { flatClickCoordinate } from './map.js';

// Draw a zoom level more detail than the default 512px tile footprint.
// The renderer uses half the pixel ratio, keeping the canvas at screen resolution.
export const TILE_SCALE = 2;

export function tileCamera(transform, projection, width, height) {
  const center = flatClickCoordinate([width / 2, height / 2], transform, projection);
  const world = 2 * Math.PI * projection.scale() * transform.k;
  if (!center || world < height - 1) return null;
  return { center, zoom: Math.log2(world * TILE_SCALE / 512) };
}

const curve = (...points) => ['interpolate', ['linear'], ['zoom'], ...points];
const road = (id, classes, minzoom, width, opacity) => ({
  id, source: 'openmaptiles', 'source-layer': 'transportation', type: 'line', minzoom,
  filter: ['all', ['==', ['geometry-type'], 'LineString'],
    ['in', ['get', 'class'], ['literal', classes]], ['!=', ['get', 'brunnel'], 'tunnel']],
  layout: { 'line-join': 'round', 'line-cap': 'round' },
  paint: {
    'line-color': '#c2c3b4',
    'line-width': curve(minzoom, .6, minzoom + 2, width, 16, width * 2),
    'line-opacity': curve(minzoom, 0, minzoom + 1, opacity, 14, opacity + .12),
  },
});

// Deliberately omit country boundaries, settlement labels and route numbers.
export const borderlessStyle = {
  version: 8,
  sources: { openmaptiles: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
  layers: [
    road('streets', ['minor', 'service', 'residential', 'living_street', 'unclassified'], 9, .9, .15),
    road('regional', ['secondary', 'tertiary'], 5.5, 1.1, .19),
    road('arterial', ['motorway', 'trunk', 'primary'], 4, 1.35, .24),
    // Keep rivers legible across road junctions and where they widen into lakes.
    { id: 'lakes', type: 'fill', source: 'openmaptiles', 'source-layer': 'water',
      filter: ['all', ['!=', ['get', 'class'], 'ocean'], ['!=', ['get', 'brunnel'], 'tunnel']],
      paint: { 'fill-color': '#203b49', 'fill-opacity': curve(2, .38, 6, .68, 10, .8) } },
    { id: 'rivers', type: 'line', source: 'openmaptiles', 'source-layer': 'waterway',
      filter: ['!=', ['get', 'brunnel'], 'tunnel'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#193648',
        'line-opacity': curve(3, .15, 5, .43, 6, .56, 8, .64, 13, .7),
        'line-width': curve(3, .7, 5, 1.25, 6, 1.65, 8, 2.1, 13, 3),
      } },
  ],
};
