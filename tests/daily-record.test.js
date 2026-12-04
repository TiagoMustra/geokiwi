import { createClient } from '@supabase/supabase-js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { loadDailyRecord } from '../src/auth/remote.js';

const userId = 'c9de45c9-c990-4523-9eb3-79fd9f42cf88';
const clientWithResponse = fetch => createClient('https://geokiwi.example.test', 'publishable-test-key', {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { fetch },
});

test('Daily record requests the player’s highest score and shows the most recent date for ties', async () => {
  const record = { challenge_date: '2026-12-01', total_points: 455 };
  const client = clientWithResponse(async input => {
    const url = new URL(input);
    assert.equal(url.pathname, '/rest/v1/daily_results');
    assert.deepEqual(Object.fromEntries(url.searchParams), {
      select: 'challenge_date,total_points',
      user_id: `eq.${userId}`,
      order: 'total_points.desc,challenge_date.desc',
      limit: '1',
    });
    return Response.json([record]);
  });
  assert.deepEqual(await loadDailyRecord(client, userId, new AbortController().signal), record);
});

test('Daily record distinguishes zero points from an empty history', async () => {
  const signal = new AbortController().signal;
  const record = { challenge_date: '2026-12-01', total_points: 0 };
  assert.deepEqual(await loadDailyRecord(clientWithResponse(async () => Response.json([record])), userId, signal), record);
  assert.equal(await loadDailyRecord(clientWithResponse(async () => Response.json([])), userId, signal), null);
});

test('Daily results compare the completed date only with earlier scores', async () => {
  const record = { challenge_date: '2026-12-01', total_points: 455 };
  const client = clientWithResponse(async input => {
    const url = new URL(input);
    assert.equal(url.searchParams.get('user_id'), `eq.${userId}`);
    assert.equal(url.searchParams.get('challenge_date'), 'lt.2026-12-04');
    assert.equal(url.searchParams.get('limit'), '1');
    return Response.json([record]);
  });
  assert.deepEqual(await loadDailyRecord(client, userId, new AbortController().signal, '2026-12-04'), record);
});
