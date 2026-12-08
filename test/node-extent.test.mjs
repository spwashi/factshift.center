import test from 'node:test';
import assert from 'node:assert/strict';
import { stageExtent } from '../src/ts/simulation/node-extent.ts';
import { latticeSeat, nextOpenSeat } from '../src/ts/simulation/stage-mark.ts';

test('the stage holds the painted circle and any larger collision body', () => {
  assert.equal(stageExtent({ r: 10 }), 10);
  assert.equal(stageExtent({ r: 10, collisionRadius: 40 }), 40);
  assert.equal(stageExtent({ r: 30, collisionRadius: 10 }), 30);
  assert.equal(stageExtent({ collisionRadius: 0 }), 5);
  assert.equal(stageExtent({}), 5);
  assert.equal(stageExtent({ r: 12, collisionRadius: Number.NaN }), 12);
});

test('a later arrival keeps the lattice and steps past a body already there', () => {
  const center = { x: 0, y: 0 };
  const origin = latticeSeat(0, center, 50);
  assert.equal(origin.x, 0);
  assert.equal(origin.y, 0);
  const neighbor = latticeSeat(1, center, 50);
  assert.equal(Math.hypot(neighbor.x, neighbor.y), 50);
  const open = nextOpenSeat(0, center, 50, [{ x: 0, y: 0, r: 30 }], 20, () => false);
  assert.ok(open.at > 0);
  const reach = 30 + 20;
  assert.ok(open.x * open.x + open.y * open.y >= reach * reach);
  const clear = nextOpenSeat(3, center, 50, [], 10, () => false);
  const expected = latticeSeat(3, center, 50);
  assert.equal(clear.at, 3);
  assert.equal(clear.x, expected.x);
  assert.equal(clear.y, expected.y);
});
