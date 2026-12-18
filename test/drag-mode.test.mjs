import test from 'node:test';
import assert from 'node:assert/strict';
import { getDragMode, toggleDragMode, linksNodesOnDrop } from '../src/js/simulation/nodes/drag-mode.ts';

test('container edits require an explicit switch to forms', () => {
  assert.equal(getDragMode(), 'links');
  assert.equal(linksNodesOnDrop(false), true);
  assert.equal(linksNodesOnDrop(true), false);
  assert.equal(toggleDragMode(), 'moves');
  assert.equal(linksNodesOnDrop(false), false);
  assert.equal(toggleDragMode(), 'forms');
  assert.equal(linksNodesOnDrop(true), true);
  assert.equal(toggleDragMode(), 'links');
});
