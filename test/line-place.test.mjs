// ↑ ↓ change the line only at an edge, while the prompt still says what is held.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arrowHint, arrowRead } from '../src/js/modes/spw/line-place.ts';

const held = 'garden[care]{seed}';
const base = { of: 4, prompt: held, held, start: 0, end: 0, wrapped: false };

test('a one-line prompt that still says the held line steps on either arrow', () => {
  assert.equal(arrowRead({ ...base, start: 3, end: 3, key: 'up' }), 'lines');
  assert.equal(arrowRead({ ...base, start: 3, end: 3, key: 'down' }), 'lines');
  assert.equal(arrowHint({ ...base, start: 3, end: 3 }), '↑ ↓ lines · Cmd/Ctrl+Enter run · Esc canvas');
});

test('an edited prompt, a selection, or a thread of one line keeps the caret', () => {
  assert.equal(arrowRead({ ...base, prompt: 'garden', key: 'up' }), 'caret');
  assert.equal(arrowRead({ ...base, start: 0, end: 4, key: 'down' }), 'caret');
  assert.equal(arrowRead({ ...base, of: 1, key: 'up' }), 'caret');
  assert.equal(arrowHint({ ...base, prompt: 'garden' }), '↑ ↓ caret · Cmd/Ctrl+Enter run · Esc canvas');
  assert.equal(arrowHint({ ...base, of: 1 }), 'Cmd/Ctrl+Enter run · Esc canvas');
});

test('a wrapped line steps from its ends and moves the caret between them', () => {
  const wrapped = { ...base, wrapped: true, prompt: held, start: 4, end: 4 };
  assert.equal(arrowRead({ ...wrapped, key: 'up' }), 'caret');
  assert.equal(arrowRead({ ...wrapped, key: 'down' }), 'caret');
  assert.equal(arrowHint(wrapped), '↑ ↓ in the line · Cmd/Ctrl+Enter run · Esc canvas');
  assert.equal(arrowRead({ ...wrapped, start: 0, end: 0, key: 'up' }), 'lines');
  assert.equal(arrowRead({ ...wrapped, start: 0, end: 0, key: 'down' }), 'caret');
  assert.equal(arrowHint({ ...wrapped, start: 0, end: 0 }), '↑ lines · ↓ caret · Cmd/Ctrl+Enter run · Esc canvas');
  assert.equal(arrowRead({ ...wrapped, start: held.length, end: held.length, key: 'down' }), 'lines');
});
