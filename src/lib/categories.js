/** Each game belongs to exactly one main category. */
export const GAME_CATEGORIES = [
  { id: 'paises', name: 'Países', icon: 'globe', description: 'Encontra ou escreve o país', games: [1, 2, 13], color: 'lime' },
  { id: 'capitais', name: 'Capitais', icon: 'city', description: 'Encontra, escreve ou aproxima', games: [3, 4, 6], color: 'orange' },
  { id: 'regionais', name: 'Mapas regionais', icon: 'map', description: 'Concelhos e estados dos EUA', games: [5, 11, 7, 12], color: 'cyan' },
  { id: 'desafios', name: 'Desafios', icon: 'book', description: 'Conhecimento geral, lugares e estádios', games: [9, 8, 10], color: 'purple' },
];
export const categoryHasGame = (category, gameId) => Boolean(category?.games.includes(gameId));
