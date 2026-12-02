import { useEffect, useState } from 'react';
import { geoMercator, geoPath } from 'd3';
import { districts } from '../data/districts.js';
import municipalities from '../data/municipios-index.json';
import { extraQueueIds, loadMunicipalityFeatures } from '../lib/extra-game.js';

const width = 224;
const height = 300;

function mapPaths(features) {
  const mainland = features.filter(feature => feature.properties.group === 'continente');
  const projection = geoMercator().fitExtent([[10, 10], [width - 10, height - 10]], {
    type: 'FeatureCollection', features: mainland,
  });
  const draw = geoPath(projection).digits(1);
  return districts.map(district => ({
    ...district,
    path: draw({
      type: 'FeatureCollection',
      features: mainland.filter(feature => String(feature.id).startsWith(district.id)),
    }),
  }));
}

export default function DistrictPicker({ selected, onChange }) {
  const [shapes, setShapes] = useState(null);
  const [failed, setFailed] = useState(false);
  const [request, setRequest] = useState(0);
  const [activeName, setActiveName] = useState(null);
  const names = districts.filter(district => selected.includes(district.id)).map(district => district.label);
  const count = names.length ? extraQueueIds('municipios', municipalities, selected).length : 0;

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

  return <div className="district-picker">
    <p className="district-picker-prompt">Escolhe os distritos no mapa.</p>
    <div className="district-map">
      {shapes ? <>
        <svg viewBox={`0 0 ${width} ${height}`} role="group" aria-label="Distritos de Portugal continental">
          {shapes.map(({ id, label, path }) => <path key={id}
            d={path} className="district-shape" vectorEffect="non-scaling-stroke"
            role="button" tabIndex={0} translate="no" lang="pt-PT" aria-label={label} aria-pressed={selected.includes(id)}
            onClick={() => toggle(id)}
            onPointerEnter={() => setActiveName(label)} onPointerLeave={() => setActiveName(null)}
            onFocus={() => setActiveName(label)} onBlur={() => setActiveName(null)}
            onKeyDown={event => {
              if (!['Enter', ' '].includes(event.key)) return;
              event.preventDefault();
              if (!event.repeat) toggle(id);
            }}>
            <title translate="no">{label}</title>
          </path>)}
        </svg>
        <span className="district-map-name" translate={activeName ? 'no' : undefined} aria-hidden="true">{activeName || 'Portugal continental'}</span>
        <span className="district-map-credit">DGT · CAOP</span>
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
      {count ? <><strong>{count} concelhos</strong><span translate="no" lang="pt-PT">{names.join(', ')}</span></> : 'Seleciona pelo menos um distrito.'}
    </p>
  </div>;
}
