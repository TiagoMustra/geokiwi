import { Cursor, Liberty, Quill } from './BadgeSymbols.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { Icon } from './Icon.jsx';

const artwork = {
  1: {icon:'globe',badge:'cursor',pt:'APONTAR O PAÍS',en:'FIND THE COUNTRY'},
  2: {icon:'globe',badge:'quill',pt:'ESCREVER O PAÍS',en:'TYPE THE COUNTRY'},
  13: {icon:'globe',badge:'cursor',pt:'ENCONTRAR O PAÍS',en:'FIND THE COUNTRY'},
  3: {icon:'city',badge:'cursor',pt:'ENCONTRAR A CAPITAL',en:'FIND THE CAPITAL'},
  4: {icon:'city',badge:'quill',pt:'ESCREVER A CAPITAL',en:'TYPE THE CAPITAL'},
  5: {icon:'map',badge:'cursor',pt:'ENCONTRAR O CONCELHO',en:'FIND THE MUNICIPALITY'},
  6: {icon:'city',badge:'pin',pt:'APROXIMAR O PIN',en:'PLACE THE PIN'},
  7: {icon:'liberty',badge:'cursor',pt:'ENCONTRAR O ESTADO',en:'FIND THE STATE'},
  8: {icon:'map',badge:'pin',pt:'EXPLORAR E APROXIMAR',en:'EXPLORE AND PIN'},
  10: {icon:'stadium',badge:'pin',pt:'LOCALIZAR O ESTÁDIO',en:'PINPOINT THE STADIUM'},
  9: {icon:'book',badge:'help',pt:'QUIZ DE GEOGRAFIA',en:'GEOGRAPHY QUIZ'},
  11: {icon:'map',badge:'quill',pt:'ESCREVER O CONCELHO',en:'TYPE THE MUNICIPALITY'},
  12: {icon:'liberty',badge:'quill',pt:'ESCREVER O ESTADO',en:'TYPE THE STATE'},
};

function ActionIcon({ name }) {
  if (name !== 'cursor' && name !== 'quill') return <Icon name={name} size={17}/>;
  const cursor = name === 'cursor';
  return <svg width="20" height="20" viewBox={cursor ? '20 11 20 20' : '21 11 20 20'}
    shapeRendering="crispEdges" style={{ '--metal': 'var(--accent)', '--light': '#fff8d8' }}>
    {cursor ? <Cursor/> : <Quill/>}
  </svg>;
}

/** One visual language for every expanded game card; artwork never gives a quiz answer. */
export default function GameCardHeading({mode,title,titleId}) {
  const {locale}=useLocale();const visual=artwork[mode];
  const art = <span className="game-card-art" aria-hidden="true">
    {visual.icon === 'liberty' ?
      <svg className="pixel-icon pixel-icon-art" width="48" height="48" viewBox="1 3 30 30"
        shapeRendering="crispEdges" style={{filter:'grayscale(1)', '--metal':'#d0d5d9'}}><Liberty/></svg> :
      <Icon name={visual.icon} size={48}/>}
    <span className="game-card-art-badge"><ActionIcon name={visual.badge}/></span></span>;
  return <div className="game-card-heading">
    {art}
    <div className="game-card-heading-copy"><span className="game-card-action">{visual[locale]}</span><h3 id={titleId}>{title}</h3></div>
    <span className="card-number" aria-hidden="true">{String(mode).padStart(2,'0')}</span>
  </div>;
}
