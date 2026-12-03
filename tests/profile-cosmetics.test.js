import assert from 'node:assert/strict';
import test from 'node:test';
import { readCosmetics, saveCosmetics } from '../src/lib/profile-cosmetics.js';

const owner = '81111111-1111-4111-8111-111111111111';
const defaults = { frame: 'plain', scarf: 'plain', hat: 'plain' };

test('equipped cosmetics restore independently for the guest and signed-in profile', () => {
  const entries = new Map();
  const storage = {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
  };
  assert.deepEqual(readCosmetics(owner, storage), defaults);
  assert.equal(saveCosmetics(null, { frame: 'moonlight', scarf: 'fern', hat: 'angler' }, storage), true);
  assert.equal(saveCosmetics(owner, { frame: 'ember', scarf: 'plain', hat: 'plain' }, storage), true);
  assert.deepEqual(readCosmetics(null, storage), { frame: 'moonlight', scarf: 'fern', hat: 'angler' });
  assert.deepEqual(readCosmetics(owner, storage), { frame: 'ember', scarf: 'plain', hat: 'plain' });
});

test('invalid saved selections fall back for the affected slot', () => {
  const storage = { getItem: () => '{"frame":"unknown","scarf":"ember"}' };
  assert.deepEqual(readCosmetics(owner, storage), { frame: 'plain', scarf: 'ember', hat: 'plain' });
  assert.deepEqual(readCosmetics(owner, { getItem: () => 'invalid json' }), defaults);
});

test('blocked storage keeps the default available and reports failed writes', () => {
  const unavailable = () => { throw new Error('Storage disabled'); };
  const storage = { getItem: unavailable, setItem: unavailable };
  assert.deepEqual(readCosmetics(owner, storage), defaults);
  assert.equal(saveCosmetics(owner, { frame: 'moonlight', scarf: 'fern', hat: 'angler' }, storage), false);
});
