import test from 'node:test';
import assert from 'node:assert/strict';
import { HELD_AXIS, inertiaForce, inertiaOf } from '../src/ts/simulation/inertia.ts';

test('each node of the held line is heavy along the axis that carries its relationship', () => {
  assert.deepEqual(inertiaOf({ kind: 'anatomy + word' }, 'role'), { x: HELD_AXIS, y: HELD_AXIS }, 'a word inside a body holds both its order and its band');
  assert.deepEqual(inertiaOf({ kind: 'anatomy + scene' }, 'role'), { x: 1, y: HELD_AXIS });
  assert.deepEqual(inertiaOf({ kind: 'anatomy + concept' }, 'role'), { x: 1, y: HELD_AXIS });
  assert.deepEqual(inertiaOf({ kind: 'anatomy + part + resonant' }, 'role'), { x: HELD_AXIS, y: 1 });
  assert.deepEqual(inertiaOf({ kind: 'anatomy + part' }, 'rows'), { x: 1, y: HELD_AXIS });
  assert.deepEqual(inertiaOf({ kind: 'anatomy + word' }, 'columns'), { x: HELD_AXIS, y: 1 });
  assert.equal(inertiaOf({ kind: 'anatomy + literal' }, 'role'), null);
  assert.equal(inertiaOf({ kind: 'file + part' }, 'rows'), null);
  assert.equal(inertiaOf({ kind: 'anatomy + word' }, 'off'), null);
});

test('a push is divided by the held axis; the seat still pulls whole', () => {
  const keep = 0.6;
  const node = { id: 'p', kind: 'anatomy + part', x: 100, y: 100, vx: 0, vy: 0 };
  inertiaForce([node], 1, 'role', keep); // first sight: left as it is, start remembered
  node.vx = 0 + 9; // a neighbour pushes 9 across and 9 down this tick
  node.vy = 0 + 9;
  inertiaForce([node], 1, 'role', keep);
  assert.equal(node.vx, 9 / HELD_AXIS, 'across is held for a part');
  assert.equal(node.vy, 9, 'down is free for a part');

  const seated = { id: 's', kind: 'anatomy + part', x: 100, y: 100, vx: 0, vy: 0, anchor: { x: 130, y: 100, strength: 0.1 } };
  inertiaForce([seated], 0.5, 'role', keep);
  seated.vx = 30 * 0.1 * 0.5; // only the seat pulls this tick
  inertiaForce([seated], 0.5, 'role', keep);
  assert.equal(seated.vx, 1.5, 'homing is not slowed');
});

test('a node in hand is never divided, and starts the next tick still', () => {
  const held = { id: 'h', kind: 'anatomy + part', x: 0, y: 0, vx: 5, vy: 5, fx: 0, fy: 0 };
  inertiaForce([held], 1, 'columns', 0.6);
  inertiaForce([held], 1, 'columns', 0.6);
  assert.equal(held.vx, 5);
});
