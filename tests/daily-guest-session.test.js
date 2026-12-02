import assert from 'node:assert/strict';
import test from 'node:test';
import { readDailyGuest, startDailyGuest } from '../src/daily/guest-session.js';

test('returning guests keep the same identity and never sign up again', async () => {
  const user = { id: 'guest', is_anonymous: true };
  const auth = {
    getSession: async () => ({ data: { session: { user } } }),
    signInAnonymously: async () => assert.fail('Guest session was recreated'),
  };
  assert.equal(await startDailyGuest(auth), user);
});

test('two tabs starting the Daily share the anonymous signup under a browser lock', async () => {
  const user = { id: 'guest', is_anonymous: true };
  let session = null, calls = 0, pending = Promise.resolve();
  const auth = {
    getSession: async () => ({ data: { session } }),
    signInAnonymously: async () => {
      calls++;
      session = { user };
      return { data: { session, user } };
    },
  };
  const locks = { request(_key, action) {
    const result = pending.then(action);
    pending = result.catch(() => {});
    return result;
  } };
  assert.deepEqual(await Promise.all([startDailyGuest(auth, locks), startDailyGuest(auth, locks)]), [user, user]);
  assert.equal(calls, 1);
});

test('a permanent session is never treated as a Daily guest', async () => {
  const auth = { getSession: async () => ({ data: { session: { user: { id: 'account', is_anonymous: false } } } }) };
  assert.equal(await readDailyGuest(auth), null);
});
