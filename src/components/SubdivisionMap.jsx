import { useEffect, useMemo, useRef } from 'react';
import { geoAlbersUsa, geoMercator, geoPath, select, zoom, zoomIdentity } from 'd3';
import { largestMunicipalityPolygons } from '../lib/extra-game.js';
import { Icon } from './Icon.jsx';

const mainlandExtent = [[340, 35], [840, 585]];
const portugalExtents = { continente: mainlandExtent, acores: [[25, 430], [310, 580]], madeira: [[845, 460], [1075, 590]] };
const islandExtents = { acores: [[55, 70], [660, 575]], madeira: [[710, 70], [1045, 575]] };
const focusedExtent = [[80, 25], [1020, 625]];
const collection = features => ({ type: 'FeatureCollection', features });

export default function SubdivisionMap({ kind, features, districts = null, onChoose, answered = false, solved = [], wrong = [], flash, keepCorrect = true, review = false, focusIds = [], playableIds = null }) {
  const svgRef = useRef(null), groupRef = useRef(null), zoomRef = useRef(null);
  const eligibleIds = useMemo(() => playableIds === null ? null : new Set(playableIds), [playableIds]);
  const islandSelection = useMemo(() => {
    if (kind !== 'municipios' || !eligibleIds) return null;
    const selected = features.filter(feature => eligibleIds.has(String(feature.id)));
    const groups = new Set(selected.map(feature => feature.properties.group));
    return groups.size && !groups.has('continente') ? groups : null;
  }, [eligibleIds, features, kind]);
  const reviewProjection = useMemo(() => {
    if (!review || kind !== 'municipios' || !focusIds.length || focusIds.length === features.length) return null;
    const ids = new Set(focusIds);
    const selected = features.filter(feature => ids.has(String(feature.id)));
    const group = selected[0]?.properties.group;
    // Keep the insets when a review spans the Atlantic.
    if (!group || !selected.every(feature => feature.properties.group === group)) return null;
    const frame = group === 'madeira' ? largestMunicipalityPolygons(selected) : collection(selected);
    return geoMercator().fitExtent(focusedExtent, frame);
  }, [review, kind, features, focusIds]);
  const paths = useMemo(() => {
    const groups = islandSelection ?? (kind === 'municipios' ? Object.keys(portugalExtents) : ['usa']);
    return Array.from(groups).flatMap(group => {
      const list = kind === 'municipios' ? features.filter(f => f.properties.group === group) : features;
      if (!list.length) return [];
      const extent = islandSelection ? islandSelection.size === 1 ? focusedExtent : islandExtents[group] : portugalExtents[group];
      const frame = islandSelection && group === 'madeira' ? largestMunicipalityPolygons(list) : collection(list);
      const projection = reviewProjection || (kind === 'estados'
        ? geoAlbersUsa().fitExtent([[45, 55], [1055, 600]], frame)
        : geoMercator().fitExtent(extent, frame));
      const path = geoPath(projection);
      return list.map(feature => ({ feature, d: path(feature) }));
    });
  }, [features, islandSelection, kind, reviewProjection]);
  const districtPath = useMemo(() => {
    if (kind !== 'municipios' || !districts || islandSelection) return null;
    const mainland = features.filter(f => f.properties.group === 'continente');
    const projection = reviewProjection || geoMercator().fitExtent(mainlandExtent, collection(mainland));
    return geoPath(projection)(districts);
  }, [kind, features, districts, islandSelection, reviewProjection]);
  useEffect(() => {
    const behavior = zoom().scaleExtent([1, 20]).extent([[0,0],[1100,650]]).clickDistance(5).on('zoom', e => { select(groupRef.current).attr('transform', e.transform); });
    zoomRef.current = behavior; const svg=select(svgRef.current); svg.call(behavior).on('dblclick.zoom',null);
    return () => svg.on('.zoom', null);
  }, []);
  return <div className="map-container subdivision-map"><svg ref={svgRef} viewBox="0 0 1100 650" role="group" aria-label="Mapa interativo. Arrasta para mover e usa os botões para ampliar."><rect width="1100" height="650" className="mercator-ocean"/><g ref={groupRef}>{paths.map(({feature,d}) => {
    const id=String(feature.id), eligible=!eligibleIds || eligibleIds.has(id);
    const locked=keepCorrect&&solved.includes(id);
    const interactive=eligible&&!answered&&!review&&!locked;
    const classes=`country ${eligible?'playable':'outside'}${eligible&&keepCorrect&&solved.includes(id)?' correct':''}${eligible&&wrong.includes(id)?' wrong':''}${eligible&&flash?.id===id?flash.correct?' correct':' wrong':''}${eligible&&flash&&!flash.correct&&flash.targetId===id?' reveal-answer':''}`;
    return <path key={id} data-subdivision-id={id} d={d || undefined} className={classes} vectorEffect="non-scaling-stroke" pointerEvents={eligible?undefined:'none'} role={interactive?'button':undefined} tabIndex={interactive?0:undefined} aria-disabled={locked&&!review?true:undefined} aria-label={interactive?`Selecionar ${feature.properties.name}`:feature.properties.name} onClick={e => { if (!e.defaultPrevented && interactive) onChoose(id); }} onKeyDown={e => { if (interactive && (e.key==='Enter'||e.key===' ')) {e.preventDefault();onChoose(id);} }} />;
  })}{districtPath && <g aria-hidden="true" pointerEvents="none">
    <path d={districtPath} className="district-boundary district-boundary-outline" vectorEffect="non-scaling-stroke" />
    <path d={districtPath} className="district-boundary" vectorEffect="non-scaling-stroke" />
  </g>}</g></svg>{districtPath && <div className="district-legend"><i/> LIMITE DE DISTRITO</div>}<div className="map-controls"><button aria-label="Aumentar zoom" onClick={() => select(svgRef.current).transition().duration(200).call(zoomRef.current.scaleBy,1.5)}><Icon name="plus"/></button><button aria-label="Diminuir zoom" onClick={() => select(svgRef.current).transition().duration(200).call(zoomRef.current.scaleBy,1/1.5)}><Icon name="minus"/></button><button aria-label="Recentrar" onClick={() => select(svgRef.current).transition().duration(200).call(zoomRef.current.transform,zoomIdentity)}><Icon name="crosshair"/></button></div><div className="map-credit">{kind==='municipios' ? 'DGT · CAOP' : 'US CENSUS · US ATLAS'}</div></div>;
}
