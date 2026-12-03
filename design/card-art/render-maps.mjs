import { readFileSync, writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import { geoAlbersUsa, geoMercator, geoPath } from 'd3';
import { largestMunicipalityPolygons } from '../../src/lib/extra-game.js';

const width = 338;
const height = 220;
const collection = features => ({ type: 'FeatureCollection', features });
const getFeatures = name => JSON.parse(readFileSync(new URL(`../../public/maps/${name}.json`, import.meta.url))).features;

function paths(features, projection) {
  const draw = geoPath(projection).digits(1);
  return features.map((feature, index) => {
    const shape = draw(feature);
    if (!shape) return null;
    const ink = (Number(feature.id) * 449 + index * 157) % 941;
    return { shape, ink };
  }).filter(Boolean);
}

function save(name, outlines, palette, rim) {
  const filled = outlines.map(({ shape, ink }) =>
    `<path d="${shape}" fill="${palette[ink % palette.length]}" stroke="${rim}" stroke-width=".58"/>`).join('');
  const halo = outlines.map(({ shape }) => `<path d="${shape}"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <defs>
      <filter id="light"><feGaussianBlur stdDeviation="5"/></filter>
      <pattern id="grid" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M12 0H0V12" fill="none" stroke="#7193a0" stroke-opacity=".14" stroke-width=".6"/></pattern>
      <clipPath id="land">${halo}</clipPath>
    </defs>
    <g fill="${rim}" opacity=".28" filter="url(#light)">${halo}</g>
    <g stroke-linejoin="round">${filled}</g>
    <rect clip-path="url(#land)" width="${width}" height="${height}" fill="url(#grid)"/>
  </svg>`;
  writeFileSync(new URL(`./${name}.png`, import.meta.url), new Resvg(svg).render().asPng());
}

const municipalities = getFeatures('municipios');
const portugueseFrames = {
  continente: [[129, 10], [315, 207]],
  acores: [[46, 105], [138, 155]],
  madeira: [[65, 169], [128, 200]],
};
const portugal = Object.entries(portugueseFrames).flatMap(([group, extent]) => {
  const features = municipalities.filter(feature => feature.properties.group === group);
  const frame = group === 'madeira' ? largestMunicipalityPolygons(features) : collection(features);
  return paths(features, geoMercator().fitExtent(extent, frame));
});
const states = getFeatures('estados');
const usa = paths(states, geoAlbersUsa().fitExtent([[10, 12], [width - 10, height - 12]], collection(states)));

save('municipalities', portugal, ['#527970', '#6c9989', '#547f7a', '#7a9777', '#34646a'], '#a8d7ba');
save('states', usa, ['#496c78', '#638a8e', '#769786', '#667e82', '#8e9176'], '#c2d5b6');
