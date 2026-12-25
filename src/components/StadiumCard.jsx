import { resumable } from '../lib/resumable.js';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { stadiums } from '../data/stadiums.js';
import { readStadiumSave, restoreStadiumGame, readStadiumRecord } from '../lib/stadium-game.js';
import GameCard from './ArcadeCard.jsx';


export const hasStadiumSave=()=>Boolean(resumable(restoreStadiumGame(readStadiumSave(),stadiums)));
export default function StadiumCard({onStart}){
 const {locale}=useLocale(),en=locale==='en',saved=resumable(restoreStadiumGame(readStadiumSave(),stadiums));
 return <GameCard mode={10} title={en?'Stadium Pinpoint':'Localiza o estádio'} record={readStadiumRecord()} saved={saved}
   scope={<span>10 {en?'rounds':'rondas'} · {stadiums.length} {en?'stadiums · Europe':'estádios · Europa'}</span>}
   onResume={()=>onStart('stadiums',10,true)} onStart={()=>onStart('stadiums',10,false)}>
   <span>{en?'Find the stadium by name':'Localiza o estádio pelo nome'}</span>
 </GameCard>;
}
