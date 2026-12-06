import test from 'node:test';
import assert from 'node:assert/strict';
import { formatEvictionSummary, formatMemoryPressure, keptRegisters } from '../src/ts/spw/register-memory.ts';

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

test('memory pressure and eviction summaries read plainly for debug and status surfaces', () => {
  assert.equal(
    formatMemoryPressure({ cells: 6, estimatedCost: 14.4, budget: { maxCost: 512, maxCells: 64 }, overBudget: false, evictableFacetCells: 2 }),
    '6 of 64 · cost 14/512 · 2 evictable',
  );
  assert.equal(
    formatMemoryPressure({ cells: 65, estimatedCost: 600, budget: { maxCost: 512, maxCells: 64 }, overBudget: true, evictableFacetCells: 0 }),
    '65 of 64 · cost 600/512 · over budget',
  );
  assert.equal(formatEvictionSummary(null), '');
  assert.equal(formatEvictionSummary({ facetEvictions: [], cellEvictions: [] }), '');
  assert.equal(
    formatEvictionSummary({ facetEvictions: [{ removedPhases: ['lex', 'parse'] }], cellEvictions: [{}] }),
    'trimmed 2 facets, 1 cell',
  );
});
