import test from 'node:test';
import assert from 'node:assert/strict';
import { debugStage } from '../src/ts/memory/debug-stage.ts';

test('a repaint keeps the selected stage, but a new run of the same line starts at its own last stage', () => {
  const first = { source: 'door[open]' };
  const next = { source: 'door[open]' };
  assert.equal(debugStage(null, first, -1, 4), 3);
  assert.equal(debugStage(first, first, 1, 4), 1);
  assert.equal(debugStage(first, next, 0, 2), 1);
  assert.equal(debugStage(first, next, 3, 0), -1);
});
