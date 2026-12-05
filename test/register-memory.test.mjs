import test from 'node:test';
import assert from 'node:assert/strict';
import { keptRegisters } from '../src/ts/spw/register-memory.ts';

const policy = (scores, protectedKeys = []) => ({ isProtected: key => protectedKeys.includes(key), evictionScore: entry => scores[entry] });

test('with room for every register, all are drawn in the order written', () => {
  const entries = [['a', 'a'], ['b', 'b']];
  assert.deepEqual(keptRegisters(entries, 5, policy({ a: 9, b: 1 })), entries);
});

test('over the limit, the least evictable are drawn, still in the order written', () => {
  const entries = [['a', 'a'], ['b', 'b'], ['c', 'c'], ['d', 'd']];
  const kept = keptRegisters(entries, 2, policy({ a: 5, b: 1, c: 9, d: 2 }));
  assert.deepEqual(kept.map(([key]) => key), ['b', 'd']);
});

test('protected registers are drawn first, however evictable', () => {
  const entries = [['x', 'x'], ['"', '"'], ['y', 'y']];
  const kept = keptRegisters(entries, 2, policy({ x: 1, '"': 99, y: 2 }, ['"']));
  assert.deepEqual(kept.map(([key]) => key), ['x', '"']);
});
