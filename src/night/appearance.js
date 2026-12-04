import { SCENE_HEIGHT, FIRE } from './scenery.js';

const artScale = SCENE_HEIGHT / 135;
export const lanternTiers = [
  { points: 10, color: '#a1aab8', core: '#c4cbd0', width: 5, height: 7, rise: 26, pt: 'cinzenta', en: 'grey' },
  { points: 30, color: '#58cce0', core: '#afe8ef', width: 6, height: 8, rise: 39, pt: 'azul-turquesa', en: 'turquoise' },
  { points: 60, color: '#ec6867', core: '#ffa398', width: 7, height: 9, rise: 53, pt: 'vermelha', en: 'red' },
  { points: 85, color: '#ad7ee4', core: '#e1b5fa', width: 8, height: 10, rise: 67, pt: 'roxa', en: 'purple' },
  { points: 100, color: '#ffd36e', core: '#fff6c1', width: 10, height: 12, rise: 83, pt: 'dourada', en: 'gold' },
].map((tier, index) => ({
  ...tier,
  width: tier.width * artScale,
  height: tier.height * artScale,
  y: FIRE.intake - tier.rise * artScale,
  flight: 980 + tier.points * 2.3,
  ascent: 2600 - index * 200,
}));

export const tierFor = points => lanternTiers.find(tier => tier.points === points);

export function feedbackRevealTime(points) {
  const tier = tierFor(points);
  if (!tier) return 460;
  return tier.flight + Math.max(tier.ascent * .83 + 700, points === 100 ? 2600 : 0);
}

const keyFor = accountId => `geokiwi:night:daily-lanterns:${accountId || 'guest'}`;
const today = () => new Date().toISOString().slice(0, 10);
const valid = result => result?.date === today() && Array.isArray(result.points)
  && result.points.length === 5 && result.points.every(points => points === 0 || tierFor(points));

export function readDailyLanterns(accountId) {
  try {
    const result = JSON.parse(localStorage.getItem(keyFor(accountId)));
    return valid(result) ? result : null;
  } catch {
    return null;
  }
}

export function rememberDailyLanterns(accountId, result) {
  if (!valid(result)) return;
  try {
    localStorage.setItem(keyFor(accountId), JSON.stringify(result));
  } catch {
    // The scene can still use the current result in memory.
  }
}

export function currentLanternPoints(result) {
  return valid(result) ? result.points : null;
}
