import assert from 'node:assert/strict';
import test from 'node:test';
import { loadDailyLeaderboard } from '../src/auth/remote.js';

test('Daily leaderboard sends the selected period and uses the server order', async () => {
  const { signal } = new AbortController();
  const rows = [
    { position: 1, display_name: 'LuaNova', points: 880 },
    { position: 1, display_name: 'NoiteClara', points: 880 },
    { position: 3, display_name: 'Kiwi', points: 440 },
  ];
  const client = {
    rpc(name, args) {
      assert.equal(name, 'get_daily_leaderboard');
      assert.deepEqual(args, { p_period: 'week' });
      return { abortSignal: async value => {
        assert.equal(value, signal);
        return { data: { rows, opted_in: false }, error: null };
      } };
    },
  };
  assert.deepEqual((await loadDailyLeaderboard(client, 'week', signal)).rows, rows);
});

test('a leaderboard awaiting deployment is distinct from an empty period or a failed request', async () => {
  const client = response => ({ rpc: () => ({ abortSignal: async () => response }) });
  const { signal } = new AbortController();
  const empty = { rows: [], opted_in: false };
  const failed = { code: '500', message: 'Unexpected error' };
  assert.equal(await loadDailyLeaderboard(client({ error: { code: 'PGRST202' } }), 'today', signal), null);
  assert.deepEqual(await loadDailyLeaderboard(client({ data: empty }), 'today', signal), empty);
  await assert.rejects(loadDailyLeaderboard(client({ error: failed }), 'today', signal), error => error === failed);
});
