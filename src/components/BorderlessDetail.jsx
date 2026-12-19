import { useEffect, useMemo, useState } from 'react';
import { geoDistance } from 'd3';
import { globePointVisible } from '../lib/globe.js';
import { byId } from '../data/index.js';

const downloads = new Map();
const projected = new WeakMap();

function loadLevel(level) {
  if (!downloads.has(level)) {
    const pending = fetch(`/maps/borderless-${level}.json`).then(response => {
      if (!response.ok) throw new Error('Map detail unavailable');
      return response.json();
    }).catch(() => {
      downloads.delete(level);
      return [];
    });
    downloads.set(level, pending);
  }
  return downloads.get(level);
}

// Keep only nearby groups. The flat map reuses projected paths while dragging.
// A globe rotation produces a new projection, so its old cache can be collected.
function Layer({ level, path, center, radius }) {
  const [cells, setCells] = useState([]);
  useEffect(() => {
    let active = true;
    loadLevel(level).then(data => { if (active) setCells(data); });
    return () => { active = false; };
  }, [level]);
  const shapes = useMemo(() => {
    if (!projected.has(path)) projected.set(path, new WeakMap());
    const cache = projected.get(path);
    const groups = { roads: [], rivers: [], lakes: [] };
    for (const cell of cells) {
      if (geoDistance(center, cell.center) > radius + cell.radius) continue;
      if (!cache.has(cell)) cache.set(cell, path(cell.geometry));
      const d = cache.get(cell);
      if (d) groups[cell.kind].push(d);
    }
    return Object.entries(groups).map(([kind, paths]) => paths.length > 0 &&
      <path key={kind} className={kind} d={paths.join('')} vectorEffect="non-scaling-stroke" />);
  }, [cells, path, center, radius]);
  return <g className={`detail-level-${level}`}>{shapes}</g>;
}

export function BorderlessDetail({ projection, path, view, width, height }) {
  const scale = projection.scale() * (view?.k ?? 1);
  const center = useMemo(() => projection.invert(view?.center ?? projection.translate()), [projection, view]);
  const halfDiagonal = Math.hypot(width, height) / 2;
  const radius = view ? (halfDiagonal + 240) / scale : Math.asin(Math.min(1, halfDiagonal / scale));
  return <g className="borderless-detail" pointerEvents="none" aria-hidden="true">
    {/* Pixels per radian keep the detail comparable on the globe and flat map. */}
    {[0, 280, 790, 2100, 3900].map((threshold, level) => scale >= threshold &&
      <Layer key={level} level={level} path={path} center={center} radius={radius} />)}
  </g>;
}

// A fixed-size point identifies the keyboard selection without tracing a border.
export function useMapFocus(borderless, projection, scale = 1) {
  const [id, setId] = useState(null);
  const point = id && byId[id].coordenadas_centro;
  const position = point && (!projection.clipAngle() || globePointVisible(point, projection)) && projection(point);
  const events = borderless ? {
    onFocus: event => {
      const country = event.target.dataset.countryId;
      if (byId[country] && event.target.matches(':focus-visible')) setId(country);
    },
    onBlur: () => setId(null),
    onPointerDownCapture: () => setId(null),
  } : {};
  const marker = position && <circle cx={position[0]} cy={position[1]} r={8 / scale}
    fill="none" stroke="var(--map-hover-border)" strokeWidth="2"
    vectorEffect="non-scaling-stroke" pointerEvents="none" aria-hidden="true" />;
  return { events, marker };
}
