import BorderlessTiles from './BorderlessTiles.jsx';
import { BorderlessDetail, useMapFocus } from './BorderlessDetail.jsx';
import { bindMapMotion } from '../lib/map-motion.js';
import { MapRipple, pulseMap } from './MapRipple.jsx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { geoPath, select, zoom, zoomIdentity, zoomTransform, pointer } from 'd3';
import { regionIncludes } from '../lib/regions.js';
import { features, byId } from '../data/index.js';
import { Icon } from './Icon.jsx';
import { COUNTRY_NAME_ZOOM_FACTOR, TYPED_ANSWER_ZOOM_FACTOR, focusGeometry, getRegionTransform, createFlatProjection, getWorldCopies, createFlatGraticule, flatClickCoordinate, microCountryFeatures } from '../lib/map.js';
import { mapPoliticalFeature } from '../lib/catalog.js';
import { loadDetailedWorld } from '../lib/flat-detail.js';
import CapitalPin from './CapitalPin.jsx';
import MapAnswerLabel from './MapAnswerLabel.jsx';

/** React owns country paths; D3 moves their parent. Each horizontal copy uses
 * the same country IDs and game state, so wrapping cannot create new answers. */
export default function WorldMap({ borderless = false, decorative = false, region = 'mundo', target, typed = false, showCapitalPin = false, keepCorrect = true, solved = [], flash, onCountryClick, disabled = false, reveal = null, queue = null, wrong = [], onPointClick = null, guessPoint = null, geographicFeature = null, geographicFeatureStatus = 'reveal', geographicPoint = null, focusReveal = false }) {
  const boxRef = useRef(null);
  const svgRef = useRef(null);
  const groupRef = useRef(null);
  const markersRef = useRef(null);
  const tileSync = useRef(null);
  const [tilesReady, setTilesReady] = useState(false);
  const tilesReadyRef = useRef(false);
  const updateTiles = useCallback(ready => {
    tilesReadyRef.current = ready;
    if (!ready && svgRef.current) {
      const svg = svgRef.current;
      const center = zoomTransform(svg).invert([svg.viewBox.baseVal.width / 2, svg.viewBox.baseVal.height / 2]);
      setView(previous => ({ ...previous, center }));
    }
    setTilesReady(ready);
  }, []);
  const zoomRef = useRef(null);
  const [size, setSize] = useState({ width: 1100, height: 590 });
  const [detail, setDetail] = useState(null);
  const [view, setView] = useState(() => getWorldCopies(zoomIdentity, createFlatProjection(1100, 590, decorative ? 'mundo' : region), 1100));
  const { width, height } = size;
  const scale = view.k;

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setSize(previous => previous.width === width && previous.height === height ? previous : { width, height });
    });
    observer.observe(boxRef.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (decorative) return;
    let active = true;
    loadDetailedWorld(features).then(land => { if (active) setDetail(land); }).catch(() => { /* The bundled 1:50m map remains fully playable. */ });
    return () => { active = false; };
  }, [decorative]);

  const projection = useMemo(() => createFlatProjection(width, height, decorative ? 'mundo' : region), [width, height, region, decorative]);
  const path = useMemo(() => geoPath(projection).digits(2), [projection]);
  const focus = useMapFocus(borderless, projection, scale);
  const period = 2 * Math.PI * projection.scale();
  const geometries = useMemo(() => (detail || features).map(mapPoliticalFeature).map(feature => ({ feature, d: path(feature) })), [path, detail]);
  const graticule = useMemo(() => borderless ? null : path(createFlatGraticule()), [borderless, path]);
  const geographicPath = useMemo(() => geographicFeature ? path(geographicFeature) : null, [geographicFeature, path]);
  const lineFeature = geographicFeature && /LineString/.test(geographicFeature.geometry?.type || geographicFeature.type);
  const geographicPosition = geographicPoint ? projection(geographicPoint) : null;
  const playableIds = useMemo(() => queue ? new Set(queue.map(c => c.id)) : null, [queue]);
  const eligible = useMemo(() => features.filter(f => byId[f.id] && (!playableIds || playableIds.has(f.id)) && regionIncludes(region, byId[f.id].continente)), [region, playableIds]);
  const targets = useMemo(() => microCountryFeatures(eligible).map(feature => ({ feature, center: projection(byId[feature.id].coordenadas_centro) })), [eligible, projection]);
  const revealPosition = reveal ? projection(reveal.showCapital ? reveal.country.coordenadas_capital : reveal.country.coordenadas_centro) : null;
  const guessPosition = guessPoint ? projection(guessPoint) : null;
  const capitalPosition = showCapitalPin && target?.coordenadas_capital ? projection(target.coordenadas_capital) : null;

  useEffect(() => {
    if (decorative) return;
    const element = select(svgRef.current);
    const [, cy] = projection.translate();
    const minScale = !typed && region === 'mundo' ? Math.min(.8, getRegionTransform(region, projection, width, height).k) : .8;
    // D3 moves the actual map immediately. Only refresh React overlays when their
    // size changes visibly, and always settle at the exact scale on release.
    function syncView(transform, settled) {
      const next = getWorldCopies(transform, projection, width);
      if (borderless && !tilesReadyRef.current) next.center = transform.invert([width / 2, height / 2]);
      setView(previous => {
        if (next.center && (!previous.center || Math.hypot(next.center[0] - previous.center[0], next.center[1] - previous.center[1]) * next.k > 140)) return next;
        if (previous.first !== next.first || previous.last !== next.last || previous.primary !== next.primary) return next;
        if (previous.k === next.k || (!settled && Math.abs(next.k / previous.k - 1) < .06)) return previous;
        return next;
      });
    }
    const behavior = zoom().scaleExtent([minScale, borderless ? 512 : 120]).extent([[0, 0], [width, height]])
      // Longitude is unlimited. Only constrain latitude to Mercator's polar bounds.
      .translateExtent([[-Infinity, cy - period / 2], [Infinity, cy + period / 2]])
      .clickDistance(5)
      .on('zoom', event => {
        select(groupRef.current).attr('transform', event.transform);
        select(markersRef.current).attr('transform', event.transform);
        tileSync.current?.(event.transform);
        syncView(event.transform, false);
      })
      .on('end.view', event => syncView(event.transform, true));
    zoomRef.current = behavior;
    return bindMapMotion(element, behavior);
  }, [decorative, width, height, projection, period, region, typed, borderless]);

  const focusId = typed ? target?.id : null;
  useEffect(() => {
    if (decorative || !zoomRef.current) return;
    if (!typed) {
      select(svgRef.current).interrupt().call(zoomRef.current.transform, getRegionTransform(region, projection, width, height));
      return;
    }
    // Camera bounds intentionally use the bundled geometry: loading extra detail
    // must never reset a camera the player has already moved.
    const selection = features.filter(f => f.id === target.id);
    const center = showCapitalPin ? target.coordenadas_capital : target.coordenadas_centro;
    const [[left, top], [right, bottom]] = path.bounds(focusGeometry(selection, center));
    const pin = showCapitalPin ? projection(target.coordenadas_capital) : null;
    const x0 = pin ? Math.min(left, pin[0]) : left, y0 = pin ? Math.min(top, pin[1]) : top;
    const x1 = pin ? Math.max(right, pin[0]) : right, y1 = pin ? Math.max(bottom, pin[1]) : bottom;
    const fit = Math.min(75, 0.76 / Math.max((x1 - x0) / width, (y1 - y0) / height));
    const k = Math.max(0.8, fit * TYPED_ANSWER_ZOOM_FACTOR * (showCapitalPin ? 1 : COUNTRY_NAME_ZOOM_FACTOR));
    const transform = zoomIdentity.translate(width / 2, height / 2).scale(k).translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    select(svgRef.current).interrupt().transition().duration(reduced ? 0 : 650).call(zoomRef.current.transform, transform);
  }, [decorative, focusId, region, typed, showCapitalPin, width, height, path, projection]);

  useEffect(() => {
    if (!focusReveal || decorative || typed || !zoomRef.current) return;
    const element = select(svgRef.current);
    if (!reveal) {
      element.interrupt().transition().duration(250).call(zoomRef.current.transform, getRegionTransform(region, projection, width, height));
      return;
    }
    const geometry = geographicFeature || { type: 'Point', coordinates: reveal.country.coordenadas_centro };
    const [[x0, y0], [x1, y1]] = path.bounds(geometry);
    if (![x0, y0, x1, y1].every(Number.isFinite)) return;
    const k = Math.max(0.8, Math.min(12, 0.62 / Math.max((x1 - x0) / width, (y1 - y0) / height)));
    const next = zoomIdentity.translate(width / 2, height / 2).scale(k).translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.interrupt().transition().duration(reduced ? 0 : 550).call(zoomRef.current.transform, next);
  }, [focusReveal, decorative, typed, reveal?.country.id, geographicFeature, region, projection, path, width, height]);

  const countryClass = useCallback(f => {
    if (decorative) return `country decoration ${['076', '124', '250', '356', '036', '710', '392'].includes(f.id) ? 'featured' : ''}`;
    const inRegion = byId[f.id] && (!playableIds || playableIds.has(f.id)) && regionIncludes(region, byId[f.id].continente);
    let classes = `country ${inRegion ? 'playable' : 'outside'} ${typed ? 'typing-country' : ''}`;
    if (typed && f.id === target?.id) classes += ' target';
    if (keepCorrect && solved.includes(f.id)) classes += ' correct';
    if (flash?.id === f.id) classes += flash.mistaken ? ' mistaken' : flash.correct ? ' correct' : ' wrong';
    if (wrong.includes(f.id)) classes += ' wrong';
    return classes;
  }, [decorative, region, typed, target?.id, keepCorrect, solved, flash, playableIds, wrong]);

  const choose = useCallback((event, f) => {
    if (onPointClick || event.defaultPrevented || disabled || typed || !byId[f.id] || (playableIds && !playableIds.has(f.id)) || !regionIncludes(region, byId[f.id].continente)) return;
    if (keepCorrect && solved.includes(f.id)) return;
    if (borderless) pulseMap(event, f.id === target.id);
    onCountryClick?.(f.id);
  }, [disabled, typed, region, onCountryClick, playableIds, onPointClick, keepCorrect, solved, borderless, target?.id]);

  // Reuse the expensive path elements while zooming. Duplicate only the small
  // interactive wrappers; geography remains SVG-sharp at every zoom level.
  const countryPaths = useMemo(() => geometries.map(({ feature: f, d }, index) => <path key={f.key} data-country-id={f.id} d={d} className={countryClass(f)} vectorEffect="non-scaling-stroke" role={!decorative && !typed && byId[f.id] && (!playableIds || playableIds.has(f.id)) ? 'button' : undefined} aria-disabled={!decorative && !typed && keepCorrect && solved.includes(f.id) ? true : undefined} aria-label={!decorative && !typed && byId[f.id] ? `Selecionar território ${index + 1} no mapa` : undefined} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose({ defaultPrevented: false }, f); } }} onClick={event => choose(event, f)} />), [geometries, countryClass, decorative, typed, choose, playableIds, keepCorrect, solved]);
  const copies = Array.from({ length: view.last - view.first + 1 }, (_, index) => view.first + index);

  // Focus only the central visible world via delegated keyboard navigation.
  useEffect(() => {
    const paths = groupRef.current?.querySelectorAll('[data-world-copy] .country[role="button"]');
    paths?.forEach(element => {
      const id = element.dataset.countryId;
      const primary = Number(element.closest('[data-world-copy]').dataset.worldCopy) === view.primary;
      element.setAttribute('tabindex', primary && !disabled && !typed && !(keepCorrect && solved.includes(id)) && byId[id] && regionIncludes(region, byId[id].continente) ? '0' : '-1');
    });
  }, [view.primary, view.first, view.last, detail, disabled, typed, region, keepCorrect, solved]);

  return <div ref={boxRef} data-borderless={borderless || undefined} className={`map-container mercator-map ${decorative ? 'decorative-map' : ''}`}>
    <svg ref={svgRef} {...focus.events} onClick={event => {
      if (!onPointClick || disabled || event.defaultPrevented) return;
      const coords = flatClickCoordinate(pointer(event, svgRef.current), zoomTransform(svgRef.current), projection);
      if (coords) {
        const shape = event.target.closest?.('[data-country-id], [data-hit-country]');
        const countryId = shape?.getAttribute('data-country-id') || shape?.getAttribute('data-hit-country') || null;
        onPointClick(coords, countryId);
      }
    }} viewBox={`0 0 ${width} ${height}`} aria-label={decorative ? 'Mapa do mundo' : 'Mapa interativo com deslocamento horizontal contínuo. Arraste para mover e use a rolagem ou os botões para ampliar.'} role={decorative ? 'img' : 'group'}>
      <rect width={width} height={height} className="mercator-ocean" />
      <g ref={groupRef}>
        {copies.map(copy => <g key={copy} data-world-copy={copy} transform={`translate(${copy * period},0)`} aria-hidden={!decorative && copy !== view.primary ? true : undefined}>
          {!borderless && <path d={graticule} className="graticule" vectorEffect="non-scaling-stroke" />}
          {countryPaths}
          {borderless && !tilesReady && <BorderlessDetail projection={projection} path={path} view={view} width={width} height={height} />}
        </g>)}
      </g>
      {borderless && <BorderlessTiles svgRef={svgRef} projection={projection} width={width} height={height} sync={tileSync} onReady={updateTiles} />}
      <g ref={markersRef}>
        {copies.map(copy => <g key={copy} transform={`translate(${copy * period},0)`} aria-hidden={!decorative && copy !== view.primary ? true : undefined}>
          {copy === view.primary && focus.marker}
          {geographicPath && <path d={geographicPath} className={`geographic-feature-overlay is-${geographicFeatureStatus} ${lineFeature ? 'is-line' : ''}`} vectorEffect="non-scaling-stroke" pointerEvents="none" />}
          {geographicPosition && <circle cx={geographicPosition[0]} cy={geographicPosition[1]} r={7 / scale} className="geographic-point-overlay" vectorEffect="non-scaling-stroke" pointerEvents="none" />}
          {!decorative && targets.map(({ feature: f, center }) => center && <circle key={`hit-${f.key}`} data-hit-country={f.id} cx={center[0]} cy={center[1]} r={Math.min(6 / scale, 9)} className={`micro-country ${countryClass(f)}`} vectorEffect="non-scaling-stroke" onClick={event => choose(event, f)} />)}
          {!decorative && guessPosition && <circle cx={guessPosition[0]} cy={guessPosition[1]} r={7 / scale} fill="var(--accent)" stroke="var(--progress-panel)" strokeWidth={2 / scale} pointerEvents="none" />}
          {!decorative && capitalPosition && !reveal && <CapitalPin position={capitalPosition} countryId={target.id} scale={scale} />}
          {!decorative && revealPosition && <MapAnswerLabel position={revealPosition} {...reveal} scale={scale} />}
          {decorative && [byId['076'], byId['250'], byId['392']].map(c => {
            const [x, y] = projection(c.coordenadas_centro);
            return <g key={c.id} transform={`translate(${x},${y})`} className="hero-map-marker"><path d="M-5-5H5V5H-5Z" /><path d="M-12 0h-5m29 0h5M0-12v-5m0 29v5" /></g>;
          })}
        </g>)}
      </g>
      {borderless && <MapRipple />}
    </svg>
    {!decorative && <>
      <div className="map-caption"><span className="status-dot" /> MAPA INTERATIVO <span className="map-scale">{scale.toFixed(1)}×</span></div>
      <div className="map-controls">
        {scale >= 8 && <span className="map-zoom-level">{Math.round(scale)}×</span>}
        <button aria-label="Aumentar zoom" onClick={() => select(svgRef.current).transition().duration(200).call(zoomRef.current.scaleBy, 1.6)}><Icon name="plus" /></button>
        <button aria-label="Diminuir zoom" onClick={() => select(svgRef.current).transition().duration(200).call(zoomRef.current.scaleBy, 1 / 1.6)}><Icon name="minus" /></button>
        <button aria-label="Recentrar região" title="Recentrar região" onClick={() => select(svgRef.current).transition().duration(350).call(zoomRef.current.transform, getRegionTransform(region, projection, width, height, !typed))}><Icon name="crosshair" /></button>
      </div>
      <div className="map-help"><span>ARRASTE SEM LIMITES LATERAIS</span><span>SCROLL PARA ZOOM</span></div>
      {tilesReady ? <div className="tiles-credit"><a href="https://openfreemap.org/" target="_blank" rel="noreferrer">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">© OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a> · Natural Earth</div> :
      <div className="map-credit">NATURAL EARTH · {detail ? '1:10M' : '1:50M'}</div>}
    </>}
  </div>;
}
