import test from 'node:test';
import assert from 'node:assert/strict';
import { operatorForce } from '../src/ts/simulation/operator-physics.ts';

const at = () => ({ x: 0, y: 0, vx: 0, vy: 0 });

test('a word shown bare still moves by the mark that leads it', () => {
  const written = { ...at(), name: '^board' };
  const seated = { ...at(), name: 'board', mark: '^' };
  operatorForce([written], 1, { x: 0, y: 0 });
  operatorForce([seated], 1, { x: 0, y: 0 });
  assert.ok(written.vy < 0);
  assert.equal(seated.vy, written.vy);
});

test('a seat carries no operator of its own', () => {
  const seat = { ...at(), name: '^', mark: '' };
  operatorForce([seat], 1, { x: 0, y: 0 });
  assert.equal(seat.vy, 0);
});
