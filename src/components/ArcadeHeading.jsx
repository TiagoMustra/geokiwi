import {useEffect,useRef} from 'react';
import {useLocale} from '../i18n/LocaleContext.jsx';
import {raceTime} from '../lib/municipal-race.js';
import {useBoard} from './useBoard.js';
import {drawCard} from './arcade-art.js';

import {Cursor,Quill} from './BadgeSymbols.jsx';
import {Icon} from './Icon.jsx';
import {rankedMode} from '../lib/ranked-modes.js';

function ModeIndicator({mode}) {
  if(mode===6)return <Icon name="pin" size={21}/>;
  const config=rankedMode(mode);
  if(!config && mode!==13)return null;
  return <svg aria-hidden="true" width="22" height="22" shapeRendering="crispEdges"
    viewBox={config?.typed?'21 11 20 20':'20 11 20 20'}>
    {config?.typed?<Quill/>:<Cursor/>}
  </svg>;
}

function CardRanking({mode,size,open}) {
  const {locale}=useLocale(), en=locale==='en';
  const {data}=useBoard(mode,open);
  const rows=data && data.filter(row=>row.position<=3 || row.is_you);
  return <div id={`ranking-${mode}`} className="art-ranking" aria-hidden={!open} aria-live="polite">
    <div className="art-caption"><span>{en?'Leaderboard':'Classificação'}</span><span>{en?'All time':'De sempre'}</span></div>
    {!data ? <p>{data===null ? (en?'Loading…':'A carregar…') : (en?'Standings unavailable':'Classificação indisponível')}</p>
      : !rows.length ? <p>{en?'Be the first on the podium.':'Sê o primeiro a subir ao pódio.'}</p>
      : rows.map(row=><div key={row.position} className="art-place" data-me={row.is_you} data-place={row.position}>
        <b>#{row.position}</b><span translate="no" title={row.display_name}>{row.is_you?(en?'You':'Tu'):row.display_name}</span>
        <span>{row.hits}<small>/{size}</small></span><time>{raceTime(row.elapsed_ms)}</time>
      </div>)}
  </div>;
}

export default function ArcadeHeading({mode,title,size,open}) {
  const canvas=useRef(null);
  useEffect(()=>drawCard(canvas.current,mode),[mode]);
  return <>
    <div className="arcade-art">
      <canvas ref={canvas} width="112" height="55" aria-hidden="true"/>
      {size && <CardRanking mode={mode} size={size} open={open}/>}
    </div>
    <h3 id={`mode-title-${mode}`}><ModeIndicator mode={mode}/>{title}</h3>
  </>;
}
