import assert from 'node:assert/strict';
import test from 'node:test';
import { alignTo } from '../src/ts/simulation/view/align.ts';

const at = (id, edge, base, w = 60) => ({ id, edge, base, left: edge - 6, right: edge + w });
const page = [at('garden', 0, 0, 140), at('soil', 0, 54), at('rain', 90, 54), at('sun', 180, 54)];

test('a word brought near an edge takes it, and near a baseline stands on it', () => {
  const onEdge = alignTo(at('note', 5, 120), page, 9);
  assert.equal(onEdge.dx, -5);
  assert.equal(onEdge.dy, 0);
  assert.deepEqual(onEdge.edge, { x: 0, from: 0, to: 120 }, 'the edge runs from the first word on it to this one');
  assert.equal(onEdge.line, undefined);
  const onLine = alignTo(at('note', 300, 49), page, 9);
  assert.equal(onLine.dy, 5);
  assert.deepEqual(onLine.line, { y: 54, from: -6, to: 360 });
  assert.equal(onLine.edge, undefined);
});

test('it takes both at once, the nearer of two, and neither from far', () => {
  const both = alignTo(at('note', 84, 60), page, 9);
  assert.deepEqual([both.dx, both.dy], [6, -6]);
  assert.equal(alignTo(at('note', 4, 0), [at('a', 0, 40), at('b', 7, 10)], 9).dx, 3);
  assert.deepEqual(alignTo(at('note', 40, 25), page, 9), { dx: 0, dy: 0 });
});
