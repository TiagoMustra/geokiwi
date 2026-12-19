export const demo = import.meta.env?.DEV && new URLSearchParams(location.search).has('competitivo');
export const RACE_SIZE = 308;
export const FEEDBACK_MS = 300;

export function raceTime(ms, precise = true) {
  const pad = n => String(Math.floor(n)).padStart(2, '0');
  return pad(ms / 60000) + ':' + pad(ms / 1000 % 60) + (precise ? '.' + pad(ms / 10 % 100) : '');
}

export function validRaceOrder(queue, ids) {
  const pool = new Set(ids);
  return Array.isArray(queue) && pool.size > 0 && queue.length === pool.size && new Set(queue).size === pool.size &&
    queue.every(id => pool.has(id));
}

// Keep network latency out of the round transition. Retries reuse the same
// index and answer so the server can acknowledge a lost response just once.
export function raceChannel(send, token, onError, size = RACE_SIZE) {
  let pending = Promise.resolve();
  let active = true;
  let final = false;
  function submit(action, payload = {}) {
    if (!active || final) return;
    if (action === 'answer' && payload.index === size - 1) final = true;
    pending = pending.then(async () => {
      for (let attempt = 0; active; attempt++) {
        try {
          const receipt = await send(action, { ...payload, token });
          if (active) return receipt;
          return;
        } catch (error) {
          if (!active) return;
          if (attempt >= 3 || error.code === 'P0001') {
            active = false;
            onError();
            return;
          }
          await new Promise(resolve => setTimeout(resolve, 600 * 2 ** attempt));
        }
      }
    });
    return pending;
  }
  return {
    submit,
    stop() {
      if (!active || final) return;
      active = false;
      void send('stop', {token}).catch(() => {});
    }
  };
}

// Allow an explicit opt-out for environments without the ranked modes migration.
export const extraRankings = Boolean(demo || import.meta.env?.VITE_EXTRA_RANKINGS !== 'false');
export const boardAvailable = mode => Boolean(mode && (mode.municipal || extraRankings));
