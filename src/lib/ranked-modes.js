// IDs match the home cards. Only full, fixed pools qualify.
const groups = [
  [[5,11], 'regionais', 308, 'Concelhos', 'Municipalities'],
  [[1,2,13], 'paises', 197, 'Países', 'Countries'],
  [[3,4], 'capitais', 197, 'Capitais', 'Capitals'],
  [[7,12], 'regionais', 50, 'Estados dos EUA', 'US states'],
];
export const rankedModes = groups.flatMap(([ids,category,size,pt,en]) =>
  ids.map(id=>({id,category,size,pt,en,typed:[2,4,11,12].includes(id),municipal:ids[0]===5,family:ids})));
export const rankedMode = id => rankedModes.find(mode=>mode.id===id);
export const rankedGroups = groups.map(([ids])=>rankedMode(ids[0]));
export const familyModes = mode => mode.family.map(rankedMode);

export function actionLabel(mode,en) {
  if (mode.id===13) return en?'No borders':'Sem fronteiras';
  return mode.typed ? (en?'Type':'Escrever') : (en?'Find':'Encontrar');
}

export function boardLabel(mode,en) {
  return (en?mode.en:mode.pt)+' · '+actionLabel(mode,en);
}

// Earlier boards return the other half of a pair. Country boards now have three results.
export function familyResult(row,board,mode) {
  if (mode.id===board.id) return row;
  if (board.category!=='paises') return row.other_result;
  if (row.country_results) return row.country_results[mode.id] ?? null;
  return board.id===13 || mode.id===13 ? undefined : row.other_result;
}
