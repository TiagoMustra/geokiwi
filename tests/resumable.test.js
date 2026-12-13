import test from 'node:test';
import assert from 'node:assert/strict';
import { resumable } from '../src/lib/resumable.js';

test('resume requires actual progress, including skipped rounds and partial lists', () => {
  const fresh = { queue: ['a', 'b'], index: 0, answers: [], foundIds: [] };
  assert.equal(resumable(null), null);
  assert.equal(resumable(fresh), null);
  const partial = { ...fresh, foundIds: ['a'] };
  const answered = { ...fresh, answers: [{ skipped: true }] };
  assert.equal(resumable(partial), partial);
  assert.equal(resumable(answered), answered);
  assert.equal(resumable({ ...answered, finished: true }), null);
});
