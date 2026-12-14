import test from 'node:test';
import assert from 'node:assert/strict';
import { unlockedTier, shownTier, preferenceKey } from '../src/lib/municipal-badges.js';

test('competitive medals require a perfect run and strict time thresholds', () => {
  for (const [elapsed_ms,tier] of [[1200000,1],[1199999,2],[900000,2],[899999,3],[0,0],[null,0]]) {
    assert.equal(unlockedTier({hits:308,elapsed_ms}),tier);
    assert.equal(unlockedTier({hits:307,elapsed_ms}),0);
  }
  assert.equal(unlockedTier(null),0);
});
test('equipped medals are optional and cannot exceed the validated result', () => {
  const best={hits:308,elapsed_ms:1000000};
  assert.equal(shownTier(best),2);
  assert.equal(shownTier({...best,badge:3}),2);
  assert.equal(shownTier({...best,badge:1}),1);
  assert.equal(shownTier({...best,badge:0}),0);
  assert.equal(shownTier({...best,localBadge:1,badge:0}),0);
  assert.notEqual(preferenceKey('a',true),preferenceKey('a',false));
  assert.notEqual(preferenceKey('a',true),preferenceKey('b',true));
});
