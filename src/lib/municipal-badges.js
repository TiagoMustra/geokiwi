import { rankedMode } from './ranked-modes.js';

// Only municipalities have agreed time goals. Missing goals never award a timed tier.
const minutes = { 5: [20,15], 11: [20,15] };
export function badgeGoal(mode, tier) {
  if (tier === 1) return mode.size+'/'+mode.size;
  const limit = minutes[mode.id]?.[tier-2];
  return limit ? '< '+limit+' min' : null;
}

export function unlockedTier(row, mode = rankedMode(5)) {
  if (row?.hits !== mode.size || !Number.isFinite(row.elapsed_ms) || row.elapsed_ms <= 0) return 0;
  const [master,legend] = minutes[mode.id] ?? [];
  if (legend && row.elapsed_ms < legend * 60000) return 3;
  return master && row.elapsed_ms < master * 60000 ? 2 : 1;
}

export function shownTier(row, mode) {
  const max = unlockedTier(row, mode);
  const badge = row?.badge ?? row?.localBadge;
  return Number.isInteger(badge) && badge >= 0 && badge <= max ? badge : max;
}

export function preferenceKey(owner, typed) {
  return 'geokiwi.municipal.badge.' + owner + (typed ? '.type' : '.find');
}
