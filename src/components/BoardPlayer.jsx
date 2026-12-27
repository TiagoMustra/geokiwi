import { actionLabel, familyModes, familyResult } from '../lib/ranked-modes.js';
import { useState } from 'react';
import { cosmeticFor } from '../lib/profile-cosmetics.js';
import { raceTime } from '../lib/municipal-race.js';
import { shownTier } from '../lib/municipal-badges.js';
import MunicipalEmblem, { awards } from './MunicipalEmblem.jsx';

export function Portrait({ row }) {
  const [failed, setFailed] = useState(false);
  const color = cosmeticFor('frame',row.frame).color;
  return <span aria-hidden="true" className="board-avatar" style={{borderColor:color,color}}>
    {!failed && row.photo?.startsWith('data:image/webp;base64,') ?
      <img alt="" src={row.photo} onError={()=>setFailed(true)}/> :
      Array.from(row.display_name.trim())[0]?.toUpperCase()}
  </span>;
}

export default function BoardPlayer({ row, onVisit, en, podium=false }) {
  return <button className={podium ? 'board-player' : 'board-player board-name'} type="button"
    title={row.display_name} onClick={event=>onVisit(row,event.currentTarget)}>
    <Portrait row={row}/>
    <span translate="no">{row.display_name}</span>
    {row.is_you && <small>{en?'You':'Tu'}</small>}
  </button>;
}

export function PublicResults({ row, board, locale, achievements=false }) {
  const en = locale === 'en';
  const modes = familyModes(board);
  const labels = modes.map(mode=>actionLabel(mode,en));
  const results = modes.map(mode=>familyResult(row,board,mode));
  return <section className="race-profile">
    <h3>{board.municipal?(en?'Portugal municipalities':'Concelhos de Portugal'):board[locale]}</h3>
    {!achievements && <div className="player-best player-best-labels">
      <div>{en?'Mode':'Modo'}</div><div>{en?'Rank':'Posição'}</div>
      <div>{en?'Correct':'Acertos'}</div><div>{en?'Time':'Tempo'}</div>
    </div>}
    {achievements ? <div className="public-awards">{results.map((result,i)=>{
      const mode = modes[i];
      const tier = shownTier(result,mode);
      return <div key={i} className="profile-panel">
        <strong>{labels[i]}</strong>
        {tier ? <><MunicipalEmblem mode={mode} tier={tier} size={86}/>
          <span>{awards[tier-1][locale]}</span></> :
          <small>{en?'No badge yet':'Sem emblema'}</small>}
      </div>;
    })}</div> : results.map((result,i)=> <div className="player-best" key={i}>
      <strong>{labels[i]}</strong>
      {result ? <>
        <span>#{result.position}</span>
        <span>{result.hits}/{board.size}</span>
        <time>{raceTime(result.elapsed_ms)}</time>
      </> : <small>{result === undefined ? (en?'Unavailable':'Indisponível') :
        (en?'No completed run':'Sem partidas concluídas')}</small>}
    </div>)}
  </section>;
}
