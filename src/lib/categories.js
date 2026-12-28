/** Each game belongs to exactly one main category. */
export const GAME_CATEGORIES = [
  { id: 'paises', name: 'Países', games: [1, 2, 13], color: 'lime' },
  { id: 'capitais', name: 'Capitais', games: [3, 4, 6], color: 'orange' },
  { id: 'regionais', name: 'Mapas regionais', games: [5, 11, 7, 12], color: 'cyan' },
  { id: 'desafios', name: 'Desafios', games: [9, 8, 10], color: 'purple' },
];
export const categoryHasGame = (category, gameId) => Boolean(category?.games.includes(gameId));
