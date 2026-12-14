// IDs match the home cards. Only full, fixed pools qualify.
const groups = [
  [[5,11], 'regionais', 308, 'Concelhos', 'Municipalities'],
  [[1,2], 'paises', 197, 'Países', 'Countries'],
  [[3,4], 'capitais', 197, 'Capitais', 'Capitals'],
  [[7,12], 'regionais', 50, 'Estados dos EUA', 'US states'],
];
export const rankedModes = groups.flatMap(([ids,category,size,pt,en]) =>
  ids.map((id,index)=>({id,category,size,pt,en,typed:index===1,municipal:ids[0]===5,other:ids[1-index]})));
export const rankedMode = id => rankedModes.find(mode=>mode.id===id);
export function boardLabel(mode,en) {
  const action = mode.typed ? (en?'Type':'Escrever') : (en?'Find':'Encontrar');
  return (en?mode.en:mode.pt)+' · '+action;
}
