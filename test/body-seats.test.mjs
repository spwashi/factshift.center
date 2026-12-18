import test from 'node:test';
import assert from 'node:assert/strict';
import { displacedSeats } from '../src/js/simulation/rects/body-seats.ts';

function pair() {
  const nodes = ['role:', 'subject:'].map((name, i) => ({
    name, id: 'anatomy:part' + i, x: 500, y: 300, anchor: { x: 58 + i * 104, y: 38 },
  }));
  const region = { x: 0, y: 0, width: 231, height: 95, fold: { members: nodes.map(n => n.id) } };
  return { nodes, region, read: () => displacedSeats([region], new Map(nodes.map(n => [n.id, n]))) };
}

test('displaced labels address the original parts in written order without moving them', () => {
  const { nodes, read } = pair();
  const [first, second] = read();
  assert.equal(first.node, nodes[0]);
  assert.equal(second.node, nodes[1]);
  assert.ok(first.x + first.width / 2 < second.x - second.width / 2);
  assert.equal(first.node.x, 500);
  nodes[0].fx = 58;
  nodes[0].fy = 38;
  assert.deepEqual(read().map(d => d.node.name), ['subject:']);
});

test('folds, particle outlines and nested roots keep their own representation', () => {
  const { nodes, region, read } = pair();
  region.fold.folded = true;
  assert.deepEqual(read(), []);
  region.fold.folded = false;
  region.outline = true;
  assert.deepEqual(read(), []);
  region.outline = false;
  nodes[1].id += ':word';
  region.fold.members[1] = nodes[1].id;
  assert.deepEqual(read().map(d => d.node.name), ['role:']);
});
