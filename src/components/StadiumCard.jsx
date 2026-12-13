import { resumable } from '../lib/resumable.js';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { stadiums } from '../data/stadiums.js';
import { readStadiumSave, restoreStadiumGame, readStadiumRecord } from '../lib/stadium-game.js';
import GameCardActions from './GameCardActions.jsx';
import GameCardHeading from './GameCardHeading.jsx';
import { Icon } from './Icon.jsx';
export const hasStadiumSave=()=>Boolean(resumable(restoreStadiumGame(readStadiumSave(),stadiums)));
export default function StadiumCard({color,onStart}){
 const {locale}=useLocale(),en=locale==='en',saved=resumable(restoreStadiumGame(readStadiumSave(),stadiums));
 return <article className={`game-card simple-game-card accent-${color}`} aria-labelledby="mode-title-10">
  <GameCardHeading mode={10} title={en?'Stadium Pinpoint':'Localiza o estádio'} titleId="mode-title-10"/>
  <p className="game-card-description">{en?'Only the stadium name. Find its location.':'Só o nome do estádio. Encontra a localização.'}</p>
  <div className="region-heading">10 {en?'ROUNDS':'RONDAS'} <span>{stadiums.length} {en?'stadiums · Europe':'estádios · Europa'}</span></div>
  <div className="card-score"><span><Icon name="trophy" size={14}/> {en?'BEST':'RECORDE'}</span><strong>{String(readStadiumRecord()).padStart(4,'0')}</strong></div>
  <GameCardActions saved={saved} onResume={()=>onStart('stadiums',10,true)} onStart={()=>onStart('stadiums',10,false)}/>
 </article>;
}
