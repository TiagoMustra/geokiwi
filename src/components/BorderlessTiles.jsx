import { useEffect, useRef } from 'react';
import { zoomTransform } from 'd3';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { borderlessStyle, tileCamera, TILE_SCALE } from '../lib/borderless-tiles.js';

// D3 remains the sole gesture and hit-test owner. MapLibre is a transparent,
// non-interactive layer between the country polygons and the feedback markers.
export default function BorderlessTiles({ svgRef, projection, width, height, sync, onReady }) {
  const host = useRef(null);
  useEffect(() => {
    let live = true, map, ready = false, usable = false;
    const container = host.current;
    function display() {
      const shown = ready && usable;
      container.style.visibility = shown ? 'visible' : 'hidden';
      onReady(shown);
    }
    function update(transform) {
      const camera = tileCamera(transform, projection, width, height);
      if (usable !== Boolean(camera)) {
        usable = Boolean(camera);
        display();
      }
      if (camera) map.jumpTo(camera);
    }
    async function start() {
      const m = await import('maplibre-gl');
      if (!live) return;
      m.setWorkerUrl(workerUrl);
      m.setWorkerCount(2);
      const initial = tileCamera(zoomTransform(svgRef.current), projection, width, height);
      map = new m.Map({
        container, style: borderlessStyle, interactive: false, attributionControl: false,
        trackResize: false, renderWorldCopies: true, fadeDuration: 0,
        pixelRatio: window.devicePixelRatio / TILE_SCALE,
        center: initial?.center ?? [0, 0], zoom: initial?.zoom ?? 1,
      });
      // A single tile can arrive long before the rest of the viewport.
      // Keep local detail until the first complete view is ready.
      let received = false;
      map.on('sourcedata', event => {
        if (event.sourceId === 'openmaptiles' && event.tile) received = true;
      });
      map.on('idle', () => {
        if (live && !ready && received) {
          ready = true;
          display();
        }
      });
      map.on('error', () => {
        if (!live) return;
        received = false;
        ready = false;
        display();
      });
      sync.current = update;
      update(zoomTransform(svgRef.current));
    }
    start().catch(() => { if (live) onReady(false); });
    return () => {
      live = false;
      sync.current = null;
      map?.remove();
      onReady(false);
    };
  }, [svgRef, projection, width, height, sync, onReady]);

  return <foreignObject width={width} height={height} pointerEvents="none" aria-hidden="true">
    <div ref={host} inert className="borderless-tiles" style={{
      width: width * TILE_SCALE, height: height * TILE_SCALE, transform: `scale(${1 / TILE_SCALE})`,
    }} />
  </foreignObject>;
}
