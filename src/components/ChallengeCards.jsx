import { resumable } from '../lib/resumable.js';
import { useState } from 'react';
import { useLocale } from '../i18n/LocaleContext.jsx';
import { readExplorerSave, readExplorerRecord } from '../lib/explorer-game.js';
import { readQuizSave, readQuizRecord } from '../quiz/storage.js';
import { DIFFICULTIES } from '../quiz/engine.js';
import { difficultyLabel } from '../quiz/presentation.js';
import { getQuizPool } from '../quiz/questions.js';
import GameCard from './ArcadeCard.jsx';

import Modal from './Modal.jsx';
import '../challenges.css';

const options=[10];
export function hasChallengeSave(kind){
  return kind==='explorer'?options.some(rounds=>resumable(readExplorerSave(rounds))):DIFFICULTIES.some(level=>options.some(rounds=>resumable(readQuizSave(rounds,level))));
}
function initialPreferences(kind){
  const saved=kind==='explorer'?options.map(rounds=>({rounds,game:readExplorerSave(rounds)})):DIFFICULTIES.flatMap(difficulty=>options.map(rounds=>({difficulty,rounds,game:readQuizSave(rounds,difficulty)})));
  const valid=saved.filter(item=>resumable(item.game)).sort((a,b)=>(b.game.updatedAt||b.game.startedAt||0)-(a.game.updatedAt||a.game.startedAt||0));
  return valid[0]||{rounds:10,difficulty:'EASY'};
}
export function ChallengeCard({kind,onStart}){
  const {locale}=useLocale(),en=locale==='en',explorer=kind==='explorer';
  const [initial]=useState(()=>initialPreferences(kind));
  const rounds=10;
  const [difficulty,setDifficulty]=useState(initial.difficulty||'EASY');
  const saved=resumable(explorer?readExplorerSave(rounds):readQuizSave(rounds,difficulty));
  const record=explorer?readExplorerRecord(rounds):readQuizRecord(rounds,difficulty);
  const title=explorer?(en?'Explore the world':'Explora o mundo'):(en?'General knowledge':'Conhecimento geral');
  const [help,setHelp]=useState(false);
  const listHint={EASY:en?'For list questions, one correct answer is enough.':'Nas perguntas de lista, basta acertar uma resposta.',MEDIUM:en?'For list questions, find half of the answers.':'Nas perguntas de lista, acerta metade das respostas.',HARD:en?'For list questions, find every answer.':'Nas perguntas de lista, acerta todas as respostas.'}[difficulty];
  return <GameCard mode={explorer?8:9} title={title} record={record} saved={saved}
    scope={<><span>{rounds} {en?'rounds':'rondas'}</span>
      {!explorer&&<a href="/downloads/conhecimento-geral.md" download>{getQuizPool(locale).length} {en?'questions':'perguntas'} ↓</a>}</>}
    onResume={()=>onStart(kind,rounds,true,difficulty)} onStart={()=>onStart(kind,rounds,false,difficulty)}>
    {explorer?<span>{en?'Cities, landscapes and places':'Cidades, paisagens e lugares'}</span>:
      <div className="arcade-levels" role="group" aria-label={en?'Quiz difficulty':'Dificuldade do quiz'}>
        {DIFFICULTIES.map(level=><button key={level} aria-pressed={difficulty===level} onClick={()=>setDifficulty(level)}>{difficultyLabel(level,locale)}</button>)}
        <button aria-label={listHint} title={listHint} onClick={()=>setHelp(true)}>?</button>
      </div>}
    {help&&<Modal title={title} onClose={()=>setHelp(false)}><p>{listHint} {en?'Partial answers also earn points.':'Acertos parciais também dão pontos.'}</p></Modal>}
  </GameCard>;
}
