import test from 'node:test';
import assert from 'node:assert/strict';
import { zoomIdentity } from 'd3';
import { createFlatProjection, getRegionTransform } from '../src/lib/map.js';
import { borderlessStyle, TILE_SCALE, tileCamera } from '../src/lib/borderless-tiles.js';

test('borderless tiles only draw water and roads, with side streets at closer zoom', () => {
  const { layers, sources } = borderlessStyle;
  assert.equal(sources.openmaptiles.url, 'https://tiles.openfreemap.org/planet');
  assert.deepEqual(new Set(layers.map(l => l['source-layer'])), new Set(['water','waterway','transportation']));
  assert.ok(layers.every(l => ['line','fill'].includes(l.type)));
  const roads = layers.filter(l => l['source-layer'] === 'transportation');
  assert.equal(roads.length, 3);
  assert.ok(roads[0].minzoom > roads[1].minzoom && roads[1].minzoom > roads[2].minzoom);
});

test('tile camera stays aligned with country hits in rotated and wrapped views', () => {
  for (const [region, coord] of [['africa',[33,-1]], ['americas',[-89,34]], ['oceania',[-178,-16]]]) {
    const projection = createFlatProjection(1320,850,region);
    const world = 2 * Math.PI * projection.scale();
    for (const k of [2,17,512]) {
      const [x,y] = projection(coord);
      const transform = zoomIdentity.translate(660,425).scale(k).translate(-x - 3 * world,-y);
      const {center,zoom} = tileCamera(transform,projection,1320,850);
      assert.ok(Math.hypot(center[0]-coord[0],center[1]-coord[1]) < 1e-8);
      assert.ok(Math.abs(512 * 2 ** zoom / TILE_SCALE - world * k) < 1e-7);
    }
  }
});

test('portrait world overview keeps local detail while the world is shorter than the screen', () => {
  const projection = createFlatProjection(390,844);
  const transform = getRegionTransform('mundo',projection,390,844);
  assert.equal(tileCamera(transform,projection,390,844),null);
});
