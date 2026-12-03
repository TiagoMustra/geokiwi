import { useEffect, useRef, useState } from 'react';
import { geoMercator, geoPath } from 'd3';
import { districts, islandRegions } from '../data/districts.js';
import municipalities from '../data/municipios-index.json';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { translate } from '../i18n/locale.js';
import { extraQueueIds, largestMunicipalityPolygons, loadMunicipalityFeatures } from '../lib/extra-game.js';

const width = 224;
const height = 300;
const islandWidth = 128;
const islandHeight = 62;
const collection = features => ({ type: 'FeatureCollection', features });

function mapPaths(features) {
  const mainland = features.filter(feature => feature.properties.group === 'continente');
  const projection = geoMercator().fitExtent([[10, 10], [width - 10, height - 10]], collection(mainland));
  const draw = geoPath(projection).digits(1);
  return {
    districts: districts.map(district => ({
      ...district,
      path: draw(collection(mainland.filter(feature => String(feature.id).startsWith(district.id)))),
    })),
    islands: islandRegions.map(region => {
      const islands = collection(features.filter(feature => feature.properties.group === region.id));
      const frame = region.id === 'madeira' ? largestMunicipalityPolygons(islands.features) : islands;
      const projection = geoMercator().fitExtent([[6, 6], [islandWidth - 6, islandHeight - 6]], frame);
      return { ...region, path: geoPath(projection).digits(1)(islands) };
    }),
  };
}

export default function DistrictPicker({ selected, onChange }) {
  const { locale } = useLocale();
  const [shapes, setShapes] = useState(null);
  const [failed, setFailed] = useState(false);
  const [request, setRequest] = useState(0);
  const [hoveredDistrict, setHoveredDistrict] = useState(null);
  const [focusedDistrict, setFocusedDistrict] = useState(null);
  const mainlandMap = useRef(null);
  const activeName = districts.find(district => district.id === focusedDistrict)?.label ?? hoveredDistrict;
  const names = [
    ...districts.filter(district => selected.includes(district.id)).map(district => district.label),
    ...islandRegions.filter(region => selected.includes(region.id)).map(region => translate(region.label, locale)),
  ];
  const count = selected.length ? extraQueueIds('municipios', municipalities, selected).length : 0;

  useEffect(() => {
    let active = true;
    loadMunicipalityFeatures().then(features => {
      if (active) setShapes(mapPaths(features));
    }).catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [request]);

  function toggle(id) {
    onChange(previous => {
      if (!previous) return previous;
      return previous.includes(id) ? previous.filter(value => value !== id) : [...previous, id];
    });
  }

  function focusDistrict(id) {
    setFocusedDistrict(id);
    mainlandMap.current?.querySelector(`[data-district="${id}"]`)?.scrollIntoView({
      block: 'nearest', inline: 'nearest',
    });
  }

  return <div className="district-picker">
    <p className="district-picker-prompt">Escolhe os distritos ou as ilhas que queres treinar.</p>
    <div className="district-map">
      {shapes ? <>
        <div className="district-map-heading">
          <span className="district-map-name" aria-hidden="true">{activeName
            ? <span translate="no" lang="pt-PT">{activeName}</span>
            : 'Portugal continental'}</span>
          <span className="district-map-credit">DGT · CAOP</span>
        </div>
        <div className="sr-only district-keyboard" role="group" aria-label="Distritos de Portugal continental">
          {shapes.districts.map(({ id, label }) => <button key={id}
            type="button" translate="no" lang="pt-PT" aria-pressed={selected.includes(id)}
            onClick={() => toggle(id)} onFocus={() => focusDistrict(id)} onBlur={() => setFocusedDistrict(null)}>
            {label}
          </button>)}
        </div>
        <svg ref={mainlandMap} className="district-mainland" viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
          {shapes.districts.map(({ id, label, path }) => <path key={id}
            d={path} className="district-shape" vectorEffect="non-scaling-stroke"
            data-district={id} data-selected={selected.includes(id) || undefined}
            data-keyboard-focus={focusedDistrict === id || undefined}
            onClick={() => toggle(id)}
            onPointerEnter={() => setHoveredDistrict(label)} onPointerLeave={() => setHoveredDistrict(null)} />)}
        </svg>
        <div className="district-map-islands" role="group" aria-label="Regiões autónomas">
          {shapes.islands.map(({ id, label, path }) => <button key={id} type="button" className="district-island"
            aria-pressed={selected.includes(id)} onClick={() => toggle(id)}>
            <svg viewBox={`0 0 ${islandWidth} ${islandHeight}`} aria-hidden="true" focusable="false">
              <path d={path} vectorEffect="non-scaling-stroke" />
            </svg>
            <span>{label}</span>
          </button>)}
        </div>
      </> : <div className="district-map-message" role="status">
        {failed ? <>
          <p>Não foi possível carregar o mapa.</p>
          <button type="button" className="secondary-button" onClick={() => {
            setFailed(false);
            setRequest(value => value + 1);
          }}>Recarregar mapa</button>
        </> : <p>A preparar o mapa…</p>}
      </div>}
    </div>
    <p className="district-selection" aria-live="polite">
      {count ? <><strong>{count} concelhos</strong><span translate="no">{names.join(', ')}</span></> : 'Seleciona pelo menos uma zona.'}
    </p>
  </div>;
}
