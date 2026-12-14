import { RACE_SIZE } from './municipal-race.js';

export function unlockedTier(row) {
  if (row?.hits !== RACE_SIZE || !Number.isFinite(row.elapsed_ms) || row.elapsed_ms <= 0) return 0;
  if (row.elapsed_ms < 15 * 60000) return 3;
  return row.elapsed_ms < 20 * 60000 ? 2 : 1;
}

export function shownTier(row) {
  const max = unlockedTier(row);
  const badge = row?.badge ?? row?.localBadge;
  return Number.isInteger(badge) && badge >= 0 && badge <= max ? badge : max;
}

export function preferenceKey(owner, typed) {
  return 'geokiwi.municipal.badge.' + owner + (typed ? '.type' : '.find');
}
