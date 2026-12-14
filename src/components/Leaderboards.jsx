import { KiwiBadge } from './MunicipalBadges.jsx';
import { shownTier } from '../lib/municipal-badges.js';
import PageHeading from './PageHeading.jsx';
import { useRef, useState } from 'react';
import { useAccount } from '../auth/AccountProvider.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { demo, RACE_SIZE, raceTime } from '../lib/municipal-race.js';
import { cosmeticFor } from '../lib/profile-cosmetics.js';
import { Icon } from './Icon.jsx';
import Modal from './Modal.jsx';
import { useBoard } from './useBoard.js';
import { RaceRules } from './MunicipalCompetition.jsx';
import { BoardKiwi, Crown, Platform } from './PodiumArt.jsx';
import '../leaderboards.css';

function jumpTo(ref) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  ref.current?.focus({preventScroll:true});
  ref.current?.scrollIntoView({block:'center', behavior:reduced ? 'instant' : 'smooth'});
}

function Standings({ typed, en }) {
  const { data, reload } = useBoard(typed);
  const own = useRef(null);
  const podium = useRef(null);
  if (!data) return <div className="board-message" role="status">
    {data === null ? (en ? 'Loading…' : 'A carregar…') : <>
      <p>{en ? 'Leaderboard unavailable.' : 'Classificação indisponível.'}</p>
      <button className="secondary-button" onClick={reload}>{en ? 'Retry' : 'Tentar novamente'}</button>
    </>}
  </div>;
  const mine = data.find(row => row.is_you);
  const others = data.filter(row => row.position > 3);
  const you = en ? 'You' : 'Tu';
  return <>
    <div className="board-podium" tabIndex={-1} ref={podium}>
      {[2,1,3].map(position => {
        const row = data.find(entry => entry.position === position);
        return <div key={position} className={'board-place place-' + position + (row ? '' : ' vacant')}
          ref={row?.is_you ? own : null} tabIndex={row?.is_you ? -1 : undefined}>
          {position === 1 && <Crown/>}
          {row ? <>
            <h2 title={row.display_name}><span translate="no">{row.display_name}</span><KiwiBadge tier={shownTier(row)} size={16}/>{row.is_you && <small>{you}</small>}</h2>
            <div className="board-score">{row.hits}<span>/{RACE_SIZE}</span><span className="board-time">{raceTime(row.elapsed_ms)}</span></div>
          </> : <h2>{en ? 'Open' : 'Livre'}</h2>}
          <div className="board-bird"><BoardKiwi position={position}/></div>
          <Platform position={position}/>
        </div>;
      })}
    </div>
    {!data.length ? <p className="board-message" role="status">{en ? 'No completed runs yet.' : 'Ainda não há partidas concluídas.'}</p> :
      <section className="board-list">
        <div className="board-line">
          <h2>{en ? 'All time' : 'Geral'} · {data.length >= 100 ? 'Top 100' :
            data.length === 1 ? (en ? '1 player' : '1 jogador') : data.length + (en ? ' players' : ' jogadores')}</h2>
          {mine && <button onClick={() => jumpTo(own)}>{en ? 'My rank' : 'A minha posição'} · #{mine.position}<Icon name="chevron" size={14}/></button>}
        </div>
        {others.length > 0 && <table>
          <thead><tr><th>#</th><th>{en ? 'Player' : 'Jogador'}</th><th>{en ? 'Correct' : 'Acertos'}</th><th>{en ? 'Time' : 'Tempo'}</th></tr></thead>
          <tbody>{others.map(row =>
            <tr key={row.position} ref={row.is_you ? own : null} tabIndex={row.is_you ? -1 : undefined}
              className={row.is_you ? 'board-me' : undefined}>
              <td>{row.position}</td>
              <th scope="row"><div className="board-name">
                <span className="board-avatar" style={{borderColor:cosmeticFor('frame',row.frame).color}}>
                  <BoardKiwi position={row.position}/>
                </span>
                <span translate="no" title={row.display_name}>{row.display_name}</span><KiwiBadge tier={shownTier(row)} size={16}/>
                {row.is_you && <small>{you}</small>}
              </div></th>
              <td>{row.hits}</td><td>{raceTime(row.elapsed_ms)}</td>
            </tr>
          )}</tbody>
        </table>}
        {others.length > 5 && <button className="board-return" onClick={() => jumpTo(podium)}>
          {en ? 'Back to podium' : 'Voltar ao pódio'} ↑
        </button>}
      </section>}
  </>;
}

export default function Leaderboards({ typed, onMode, onBack, onLogin, onStart }) {
  const { locale } = useLocale();
  const en = locale === 'en';
  const { user } = useAccount();
  const [confirm, setConfirm] = useState(false);
  const modes = en ? ['Municipalities · Find', 'Municipalities · Type'] : ['Concelhos · Encontrar', 'Concelhos · Escrever'];
  return <main className="player-profile leaderboard-page">
    <PageHeading id="boards-title" title={en ? 'Leaderboards' : 'Classificações'} onBack={onBack}/>
    <div className="board-filters">
      <label>
        <Icon name="map" size={18}/>
        <select aria-label={en ? 'Game' : 'Jogo'} value={Number(typed)} onChange={e => onMode(e.target.value === '1')}>
          {modes.map((mode,i) => <option key={i} value={i}>{mode}</option>)}
        </select>
        <Icon name="chevron" size={13}/>
      </label>
      <button onClick={() => setConfirm(true)}><Icon name="play" size={17}/>{en ? 'Compete' : 'Competir'}</button>
    </div>
    {demo && <small>Demo</small>}
    <Standings key={String(typed)} typed={typed} en={en}/>
    {confirm && <Modal title={modes[Number(typed)]} kicker={en ? 'COMPETITIVE' : 'COMPETITIVO'} onClose={() => setConfirm(false)}>
      <RaceRules typed={typed}/>
      <div className="modal-actions"><button className="primary-button" onClick={() => {
        setConfirm(false);
        if (demo || user) onStart();
        else onLogin();
      }}>{demo || user ? (en ? 'Start' : 'Começar') : (en ? 'Sign in to play' : 'Entrar para jogar')}</button></div>
    </Modal>}
  </main>;
}
