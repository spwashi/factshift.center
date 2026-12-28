import test from 'node:test';
import assert from 'node:assert/strict';
import { amountOf, forgetGroup, forgetRow, MEMORY_STRATA, momentOf, readMemory } from '../src/ts/memory/catalog.ts';

function storage(entries) {
  const map = new Map(Object.entries(entries));
  return {
    get length() { return map.size; },
    key: (index) => [...map.keys()][index] ?? null,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    removeItem: (key) => { map.delete(key); },
    has: (key) => map.has(key),
  };
}

test('a kept list is counted in its own unit, and a habit says its setting', () => {
  assert.equal(amountOf('["a","b"]', ['line', 'lines']), '2 lines');
  assert.equal(amountOf('["a"]', ['line', 'lines']), '1 line');
  assert.equal(amountOf('lively'), 'lively');
  assert.equal(amountOf('"links"'), 'links');
  assert.equal(amountOf('{"a":1,"b":2,"c":3}', ['container', 'containers']), '3 containers');
});

test('the catalog reads this page apart, names known kinds, and still lists what it does not know', () => {
  const kept = storage({
    'factshift.talk': '["x","y","z"]',
    'factshift.drag': 'links',
    'factshift.reading.depth': '1',
    'factshift.reading.labels': '0',
    'factshift.surprise': '42',
    '/@parameters.nodes-input': '[{},{}]',
    '/other@parameters.nodes-input': '[{}]',
    '/third@filter-query': '"*"',
    'unrelated.key': '1',
  });
  const { rows, otherPages } = readMemory(kept, '/');
  const by = Object.fromEntries(rows.map((row) => [row.id, row]));
  assert.equal(by['factshift.talk'].amount, '3 lines');
  assert.equal(by['factshift.talk'].group, 'made');
  assert.equal(by['factshift.drag'].amount, 'links');
  assert.equal(by['factshift.reading.'].amount, '2 choices');
  assert.equal(by['page:parameters.nodes-input'].amount, '2 nodes');
  assert.equal(by['page:parameters.nodes-input'].group, 'page');
  assert.equal(by['factshift.surprise'].group, 'other');
  assert.ok(!rows.some((row) => row.id === 'unrelated.key'), 'keys that are not the canvas’s are left out');
  assert.deepEqual(otherPages, { pages: 2, items: 2, keys: ['/other@parameters.nodes-input', '/third@filter-query'] });
});

test('a kept moment reads as a date, and the menu and folds are named', () => {
  const at = Date.UTC(2026, 11, 4, 15, 30);
  assert.ok(!/\d{6}/.test(momentOf(String(at))), 'no raw milliseconds');
  assert.equal(momentOf('not a time'), 'not a time');
  const { rows } = readMemory(storage({ 'factshift.saved-at': String(at), 'factshift.menu.spw': 'k', 'factshift.folds': '{"feel":true}' }), '/');
  const by = Object.fromEntries(rows.map((row) => [row.id, row]));
  assert.equal(by['factshift.saved-at'].group, 'made');
  assert.equal(by['factshift.menu.'].group, 'habit');
  assert.equal(by['factshift.folds'].group, 'habit');
});

test('forgetting a row removes every key it holds', () => {
  const kept = storage({ 'factshift.reading.a': '1', 'factshift.reading.b': '0' });
  const row = readMemory(kept, '/').rows[0];
  forgetRow(kept, row);
  assert.equal(kept.length, 0);
});

test('memory strata name all five layers and forgetGroup clears one layer without touching others', () => {
  assert.deepEqual(MEMORY_STRATA.map(s => s.id), ['stage', 'visit', 'page', 'made', 'habit']);
  const kept = storage({
    'factshift.talk': '["a"]',
    'factshift.pinch': 'scale',
    'factshift.settings': '^look{bench}',
    '/@parameters.nodes-input': '[{}]',
  });
  const reading = readMemory(kept, '/');
  const removed = forgetGroup(kept, reading.rows, 'habit');
  assert.deepEqual(removed.sort(), ['factshift.pinch', 'factshift.settings']);
  assert.equal(kept.has('factshift.talk'), true, 'authored corpus stays untouched');
  assert.equal(kept.has('/@parameters.nodes-input'), true, 'page saves stay untouched');
});
