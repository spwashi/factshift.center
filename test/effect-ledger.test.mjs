import test from 'node:test';
import assert from 'node:assert/strict';
import { agoOf, createLedger, runEntry } from '../src/ts/memory/ledger.ts';

const run = (source, issues = 0) => ({
  source,
  result: { success: issues === 0, issues: Array.from({ length: issues }) },
  precipitates: [{ stage: 'parse', delta: '3 nodes' }, { stage: 'bind', delta: '2 registers' }],
});

test('the ledger keeps what happened newest first, within its limit, and a repeated press once', () => {
  const ledger = createLedger(3);
  ledger.record({ at: 1, tool: 'node', said: 'row' });
  ledger.record({ at: 2, tool: 'node', said: 'row' });
  ledger.record({ at: 3, tool: 'filter', said: 'kept 2' });
  ledger.record({ at: 4, tool: 'reflex', said: 'charge -30 → -130' });
  ledger.record({ at: 5, tool: 'node', said: 'ring' });
  assert.deepEqual(ledger.entries().map((entry) => entry.said), ['ring', 'charge -30 → -130', 'kept 2']);
});

test('a run leaves its stages only while steps are chosen', () => {
  const quiet = runEntry(run('door[open]{hinge}'), false, 10);
  assert.equal(quiet.said, 'ran door[open]{hinge}');
  assert.equal(quiet.stages, undefined);
  const traced = runEntry(run('door', 2), true, 10);
  assert.equal(traced.said, 'ran door · 2 issues');
  assert.deepEqual(traced.stages, [{ stage: 'parse', delta: '3 nodes' }, { stage: 'bind', delta: '2 registers' }]);
});

test('ago is said in a word or two', () => {
  assert.equal(agoOf(0, 10_000), 'now');
  assert.equal(agoOf(0, 5 * 60_000), '5 min');
  assert.equal(agoOf(0, 3 * 3_600_000), '3 h');
});
