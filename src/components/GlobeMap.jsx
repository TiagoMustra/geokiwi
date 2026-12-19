import { BorderlessDetail, useMapFocus } from './BorderlessDetail.jsx';
import { movingGlobePath } from '../lib/globe-motion.js';
import { createMomentum, mapWheelDelta } from '../lib/map-motion.js';
import { MapRipple, pulseMap } from './MapRipple.jsx';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { geoGraticule10, geoPath } from 'd3';
import { microCountryFeatures } from '../lib/map.js';
import { regionIncludes } from '../lib/regions.js';
import { features, byId } from '../data/index.js';
import { clampGlobeZoom, createGlobeProjection, getGlobeCamera, globePointVisible, globeRadius, rotateGlobe, simplifyGlobeFeatures } from '../lib/globe.js';
import { Icon } from './Icon.jsx';
import CapitalPin from './CapitalPin.jsx';
import MapAnswerLabel from './MapAnswerLabel.jsx';

const movingFeatures = simplifyGlobeFeatures(features);
const graticule = geoGraticule10();
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export default function GlobeMap({ borderless = false, decorative = false, region = 'mundo', target, typed = false, showCapitalPin = false, keepCorrect = true, solved = [], flash, onCountryClick, disabled = false, reveal = null, queue = null, wrong = [] }) {
  const boxRef = useRef(null);
  const svgRef = useRef(null);
  const frameRef = useRef(null);
  const wheelTimer = useRef(null);
  const pointers = useRef(new Map());
  const dragStart = useRef(null);
  const ignoreClick = useRef(false);
  const [size, setSize] = useState({ width: 1100, height: 590 });
  const [camera, setCamera] = useState(() => getGlobeCamera({ width: 1100, height: 590, region, typed, target, showCapitalPin, features }));
  const cameraRef = useRef(camera);
  const [moving, setMoving] = useState(false);
  const gradientId = useId().replaceAll(':', '');
  const { width, height } = size;
  const radius = globeRadius(width, height);

  // Coalesce high-frequency pointer events; never drop the latest camera state.
  const updateCamera = useCallback(next => {
    cameraRef.current = next;
    if (frameRef.current === null) frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      setCamera(cameraRef.current);
    });
  }, []);

  const momentum = useMemo(() => createMomentum((dx, dy) => {
    updateCamera(rotateGlobe(cameraRef.current, dx, dy, radius));
  }, () => setMoving(false)), [radius, updateCamera]);

  useEffect(() => () => momentum.cancel(), [momentum]);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setSize({ width, height });
    });
    observer.observe(boxRef.current);
    return () => {
      observer.disconnect();
      if (frameRef.current !== null) { cancelAnimationFrame(frameRef.current); frameRef.current = null; }
      clearTimeout(wheelTimer.current);
    };
  }, []);

  const focusId = typed ? target?.id : null;
  useEffect(() => {
    momentum.cancel();
    pointers.current.clear();
    setMoving(false);
    updateCamera(getGlobeCamera({ width, height, region, typed, target, showCapitalPin, features }));
    // In click modes, changing the question must NOT reveal or turn toward the
    // answer. Keep the player's orientation until the region or view changes.
  }, [width, height, region, typed, focusId, showCapitalPin, updateCamera, momentum]);

  useEffect(() => {
    if (decorative) return;
    const svg = svgRef.current;
    const wheel = event => {
      event.preventDefault();
      momentum.cancel();
      setMoving(true);
      updateCamera({ ...cameraRef.current, zoom: clampGlobeZoom(cameraRef.current.zoom * 2 ** mapWheelDelta(event)) });
      clearTimeout(wheelTimer.current);
      wheelTimer.current = setTimeout(() => setMoving(false), 160);
    };
    svg.addEventListener('wheel', wheel, { passive: false });
    return () => svg.removeEventListener('wheel', wheel);
  }, [decorative, momentum, updateCamera]);

  const projection = useMemo(() => createGlobeProjection(width, height, camera), [width, height, camera]);
  const path = useMemo(() => geoPath(projection).digits(2), [projection]);
  const geometries = useMemo(() => {
    const draw = moving ? movingGlobePath(projection, path) : path;
    return (moving && camera.zoom < 8 ? movingFeatures : features).map(feature => ({ feature, d: draw(feature) }));
  }, [moving, projection, path, camera.zoom]);
  const grid = useMemo(() => borderless ? null : path(graticule), [path, borderless]);
  const focus = useMapFocus(borderless, projection);
  const playableIds = useMemo(() => queue ? new Set(queue.map(c => c.id)) : null, [queue]);
  const microCountries = useMemo(() => microCountryFeatures(features.filter(f => byId[f.id] && (!playableIds || playableIds.has(f.id)) && regionIncludes(region, byId[f.id].continente))), [region, playableIds]);
  const capitalPosition = showCapitalPin && globePointVisible(target?.coordenadas_capital, projection) ? projection(target.coordenadas_capital) : null;

  function pointerDown(event) {
    if (decorative || event.button !== 0) return;
    momentum.cancel();
    clearTimeout(wheelTimer.current);
    if (!pointers.current.size) {
      setMoving(false);
      momentum.record(event.clientX, event.clientY);
      ignoreClick.current = false;
      dragStart.current = [event.clientX, event.clientY];
    }
    pointers.current.set(event.pointerId, [event.clientX, event.clientY]);
    if (pointers.current.size > 1) { ignoreClick.current = true; setMoving(true); }
  }

  function pointerMove(event) {
    if (!pointers.current.has(event.pointerId)) return;
    const previous = [...pointers.current.values()];
    const oldPoint = pointers.current.get(event.pointerId);
    const nextPoint = [event.clientX, event.clientY];
    pointers.current.set(event.pointerId, nextPoint);
    const current = [...pointers.current.values()];
    if (current.length === 1) {
      const origin = ignoreClick.current ? oldPoint : dragStart.current;
      if (!ignoreClick.current && distance(nextPoint, origin) < 5) return;
      ignoreClick.current = true;
      setMoving(true);
      momentum.record(...nextPoint);
      updateCamera(rotateGlobe(cameraRef.current, nextPoint[0] - origin[0], nextPoint[1] - origin[1], radius));
    } else if (current.length === 2) {
      const before = distance(previous[0], previous[1]);
      const after = distance(current[0], current[1]);
      const dx = (current[0][0] + current[1][0] - previous[0][0] - previous[1][0]) / 2;
      const dy = (current[0][1] + current[1][1] - previous[0][1] - previous[1][1]) / 2;
      let next = rotateGlobe(cameraRef.current, dx, dy, radius);
      if (before > 0) next = { ...next, zoom: clampGlobeZoom(next.zoom * after / before) };
      updateCamera(next);
    }
    event.preventDefault();
    // Capture only after a drag begins: ordinary taps keep their country path
    // as the click target, while drags continue outside the sphere or SVG.
    if (!svgRef.current.hasPointerCapture(event.pointerId)) svgRef.current.setPointerCapture(event.pointerId);
  }

  function pointerUp(event) {
    if (!pointers.current.has(event.pointerId)) return;
    if (event.type === 'pointercancel') ignoreClick.current = true;
    pointers.current.delete(event.pointerId);
    if (svgRef.current.hasPointerCapture(event.pointerId)) svgRef.current.releasePointerCapture(event.pointerId);
    if (!pointers.current.size) {
      if (event.type !== 'pointerup' || !ignoreClick.current || !momentum.release()) setMoving(false);
      dragStart.current = null;
    }
    else dragStart.current = [...pointers.current.values()][0];
  }

  const revealCoordinates = reveal && (reveal.showCapital ? reveal.country.coordenadas_capital : reveal.country.coordenadas_centro);
  const revealPosition = revealCoordinates && globePointVisible(revealCoordinates, projection) ? projection(revealCoordinates) : null;

  function changeZoom(factor) {
    momentum.cancel();
    updateCamera({ ...cameraRef.current, zoom: clampGlobeZoom(cameraRef.current.zoom * factor) });
  }
  function reset() {
    momentum.cancel();
    const initial = getGlobeCamera({ width, height, region, typed, target, showCapitalPin, features });
    updateCamera(initial);
  }
  function choose(event, feature) {
    if (event.defaultPrevented || decorative || typed || disabled || !byId[feature.id] || (playableIds && !playableIds.has(feature.id)) || !regionIncludes(region, byId[feature.id].continente)) return;
    if (keepCorrect && solved.includes(feature.id)) return;
    if (borderless) pulseMap(event, feature.id === target.id);
    onCountryClick?.(feature.id);
  }
  function classes(feature) {
    if (decorative) return `country decoration ${['076', '124', '250', '356', '036', '710', '392'].includes(feature.id) ? 'featured' : ''}`;
    const eligible = byId[feature.id] && (!playableIds || playableIds.has(feature.id)) && regionIncludes(region, byId[feature.id].continente);
    return `country ${eligible ? 'playable' : 'outside'}${typed ? ' typing-country' : ''}${typed && feature.id === target?.id ? ' target' : ''}${keepCorrect && solved.includes(feature.id) ? ' correct' : ''}${flash?.id === feature.id ? flash.mistaken ? ' mistaken' : flash.correct ? ' correct' : ' wrong' : ''}${wrong.includes(feature.id) ? ' wrong' : ''}`;
  }
  function keyDown(event) {
    if (decorative) return;
    const arrows = { ArrowLeft: [-40, 0], ArrowRight: [40, 0], ArrowUp: [0, -40], ArrowDown: [0, 40] };
    if (arrows[event.key]) {
      momentum.cancel();
      event.preventDefault();
      updateCamera(rotateGlobe(cameraRef.current, ...arrows[event.key], radius));
    } else if (['+', '=', '-', '_', 'Home'].includes(event.key)) {
      event.preventDefault();
      if (event.key === 'Home') reset();
      else changeZoom(['+', '='].includes(event.key) ? 1.5 : 1 / 1.5);
    }
  }

  return <div ref={boxRef} data-borderless={borderless || undefined} className={`map-container globe-container ${moving ? 'is-navigating' : ''} ${decorative ? 'decorative-map' : ''}`} data-map-view="globe">
    <svg ref={svgRef} {...focus.events} viewBox={`0 0 ${width} ${height}`} role={decorative ? 'img' : 'group'} tabIndex={decorative ? undefined : 0} aria-label={decorative ? 'Globo terrestre' : 'Globo terrestre interativo. Arraste ou use as setas para rodar. Use scroll, pinch ou os botões para ampliar.'}
      onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp} onLostPointerCapture={event => { if (event.target === svgRef.current) pointerUp(event); }} onKeyDown={keyDown}
      onClickCapture={event => { if (ignoreClick.current) { event.preventDefault(); event.stopPropagation(); ignoreClick.current = false; } }}>
      <defs>
        <pattern id={`${gradientId}-dots`} width="22" height="22" patternUnits="userSpaceOnUse"><rect width="1" height="1" fill="#456778" opacity="0.35" /></pattern>
        <radialGradient id={`${gradientId}-ocean`} cx="35%" cy="28%" r="80%"><stop stopColor="var(--ocean-near)" /><stop offset="0.64" stopColor="var(--ocean-mid)" /><stop offset="1" stopColor="var(--ocean-far)" /></radialGradient>
        <radialGradient id={`${gradientId}-light`} cx="35%" cy="28%" r="72%"><stop stopColor="#ffffff" stopOpacity="0.05" /><stop offset="0.5" stopColor="#06111b" stopOpacity="0" /><stop offset="1" stopColor="#020912" stopOpacity="var(--globe-shade)" /></radialGradient>
      </defs>
      <rect width={width} height={height} fill={`url(#${gradientId}-dots)`} />
      <circle className="globe-atmosphere" cx={width / 2} cy={height / 2} r={radius * camera.zoom + 3} />
      <circle className="globe-ocean" cx={width / 2} cy={height / 2} r={radius * camera.zoom} fill={`url(#${gradientId}-ocean)`} />
      {!borderless && <path d={grid} className="graticule" vectorEffect="non-scaling-stroke" />}
      {geometries.map(({ feature, d }, index) => {
        const locked = !typed && keepCorrect && solved.includes(feature.id);
        const playable = d && !decorative && !typed && !disabled && !locked && byId[feature.id] && (!playableIds || playableIds.has(feature.id)) && regionIncludes(region, byId[feature.id].continente);
        return <path key={feature.key} data-country-id={feature.id} d={d || undefined} className={classes(feature)} vectorEffect="non-scaling-stroke" tabIndex={playable ? 0 : undefined} role={playable ? 'button' : undefined} aria-label={!decorative && !typed && byId[feature.id] ? `Selecionar território ${index + 1} no globo` : undefined} onClick={event => choose(event, feature)} onKeyDown={event => { if (playable && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); choose({ defaultPrevented: false }, feature); } }} />;
      })}
      {borderless && <BorderlessDetail projection={projection} path={path} width={width} height={height} />}
      {focus.marker}
      <circle className="globe-light" cx={width / 2} cy={height / 2} r={radius * camera.zoom} fill={`url(#${gradientId}-light)`} />
      {!decorative && microCountries.filter(feature => globePointVisible(byId[feature.id].coordenadas_centro, projection)).map(feature => {
        const position = projection(byId[feature.id].coordenadas_centro);
        return <circle key={feature.key} data-hit-country={feature.id} cx={position[0]} cy={position[1]} r="6" className={`micro-country ${classes(feature)}`} vectorEffect="non-scaling-stroke" onClick={event => choose(event, feature)} />;
      })}
      {!decorative && capitalPosition && !reveal && <CapitalPin position={capitalPosition} countryId={target.id} />}
      {!decorative && revealPosition && <MapAnswerLabel position={revealPosition} {...reveal} />}
      {borderless && <MapRipple />}
    </svg>
    {!decorative && <>
      <div className="map-caption"><span className="status-dot" /> GLOBO INTERATIVO <span className="map-scale">{camera.zoom.toFixed(1)}×</span></div>
      <div className="map-controls">
        {camera.zoom >= 8 && <span className="map-zoom-level">{Math.round(camera.zoom)}×</span>}
        <button aria-label="Aumentar zoom" onClick={() => changeZoom(1.6)}><Icon name="plus" /></button>
        <button aria-label="Diminuir zoom" onClick={() => changeZoom(1 / 1.6)}><Icon name="minus" /></button>
        <button aria-label="Recentrar globo" title="Recentrar globo" onClick={reset}><Icon name="crosshair" /></button>
      </div>
      <div className="map-help"><span>ARRASTE PARA RODAR A ESFERA</span><span>SCROLL / PINCH PARA ZOOM</span></div>
      <div className="map-credit">NATURAL EARTH · GLOBO 3D</div>
    </>}
  </div>;
}
