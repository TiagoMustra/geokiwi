import test from 'node:test';
import assert from 'node:assert/strict';
import { zoomIdentity } from 'd3';
import { createMomentum, mapWheelDelta } from '../src/lib/map-motion.js';
import { createFlatProjection, getWorldCopies } from '../src/lib/map.js';

test('zoom respects wheel units, direction and a per-event limit', () => {
  assert.equal(mapWheelDelta({ deltaY: 36 }), mapWheelDelta({ deltaY: 1, deltaMode: 1 }));
  assert.equal(mapWheelDelta({ deltaY: -1000 }), 1);
  assert.equal(mapWheelDelta({ deltaY: 1000 }), -1);
  assert.ok(mapWheelDelta({ deltaY: -5, ctrlKey: true }) > mapWheelDelta({ deltaY: -5 }));
});

test('a zoomed map only mounts the visible world until the edge approaches', () => {
  const projection = createFlatProjection(1100, 650);
  const transform = zoomIdentity.translate(550, 325).scale(4).translate(-550, -325);
  const view = getWorldCopies(transform, projection, 1100);
  assert.equal(view.first, view.last);
});

test('a flick slows down, can be interrupted and respects reduced motion and a paused release', t => {
  let tick;
  let reduced = false;
  globalThis.window = { matchMedia: () => ({ matches: reduced }) };
  globalThis.requestAnimationFrame = callback => { tick = callback; return 1; };
  globalThis.cancelAnimationFrame = () => { tick = null; };
  t.after(() => {
    delete globalThis.window;
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  });
  const steps = [];
  const motion = createMomentum((x,y) => steps.push([x,y]));
  const flick = time => {
    motion.record(0, 0, time - 40);
    motion.record(40, -20, time);
    return motion.release();
  };
  const time = performance.now();
  assert.ok(flick(time));
  tick(time + 20);
  tick(time + 40);
  assert.ok(steps[0][0] > steps[1][0] && steps[1][0] > 0);
  assert.equal(steps[0][1], -steps[0][0] / 2);
  motion.cancel();
  assert.equal(tick, null);
  assert.equal(flick(time - 120), false);
  reduced = true;
  assert.equal(flick(performance.now()), false);
});

test('moving globe matches the orthographic projection and clips at the horizon', async () => {
  const { createGlobeProjection } = await import('../src/lib/globe.js');
  const { movingGlobePath } = await import('../src/lib/globe-motion.js');
  const { geoPath } = await import('d3');
  const polygon = points => ({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [points] } });
  for (const rotation of [[0, 0, 0], [30, -45, 0], [-160, 60, 0]]) {
    const projection = createGlobeProjection(900, 600, { rotation, zoom: 1.5 });
    const path = geoPath(projection);
    const draw = movingGlobePath(projection, path);
    const [lon, lat] = rotation.map(n => -n);
    const first = [lon + 4, lat + 3];
    const expected = projection(first).map(Math.round);
    const visible = polygon([first, [lon + 5, lat + 3], [lon + 4, lat + 2], first]);
    assert.ok(draw(visible).startsWith('M' + expected.join(',') + 'L'));
    const hidden = polygon([[lon+180,-lat], [lon+180,-lat+1], [lon+181,-lat], [lon+180,-lat]]);
    assert.equal(draw(hidden), '');
    const crossing = polygon([[lon+88,0], [lon+88,1], [lon+92,0], [lon+88,0]]);
    assert.equal(draw(crossing), path(crossing));
  }
});

test('borderless landmarks have no names or boundaries and load roads only in the close views', async () => {
  const { readFile } = await import('node:fs/promises');
  const { geoContains, geoArea } = await import('d3');
  for (let level = 0; level < 5; level++) {
    const cells = JSON.parse(await readFile(new URL('../public/maps/borderless-' + level + '.json', import.meta.url)));
    assert.ok(cells.length > 0);
    if (!level) assert.ok(cells.some(cell => geoContains(cell.geometry, [33, -1])), 'Lake Victoria');
    for (const cell of cells) {
      assert.deepEqual(Object.keys(cell).sort(), ['center', 'geometry', 'kind', 'radius']);
      assert.ok((level >= 3 ? ['roads'] : ['lakes', 'rivers']).includes(cell.kind));
      assert.ok(cell.center.every(Number.isFinite) && Number.isFinite(cell.radius));
      if (cell.kind === 'lakes') assert.ok(geoArea(cell.geometry) < 1, 'lake fills cannot cover the globe');
      else assert.equal(cell.geometry.type, 'MultiLineString');
    }
  }
});
