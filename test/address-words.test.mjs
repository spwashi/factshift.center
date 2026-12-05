import test from 'node:test';
import assert from 'node:assert/strict';
import { addressRows } from '../src/js/modes/querystring/address-words.ts';

const words = {
  feel: (key, value) => (key === 'charge' ? { name: 'spacing', word: Number(value) <= -30 ? 'apart' : 'close' } : null),
  tool: (mode) => (mode === 'debug' ? 'remember' : mode),
};

test('the address reads as names: the line and the tool first, the feel in its words, the rest by key', () => {
  const rows = addressRows([['zeta', '1'], ['charge', '-30'], ['mode', 'debug'], ['spw', 'cut{rough}'], ['debug', '']], words);
  assert.deepEqual(rows.map((row) => [row.name, row.said]), [
    ['the held line', 'cut{rough}'],
    ['the tool open', 'remember'],
    ['spacing', 'apart'],
    ['debug', 'on'],
    ['zeta', '1'],
  ]);
  assert.equal(rows.find((row) => row.key === 'charge').raw, '-30');
});

test('a long held line is clipped in the row and kept whole in raw', () => {
  const line = 'x'.repeat(120);
  const [row] = addressRows([['spw', line]], words);
  assert.equal(row.said.length, 80);
  assert.equal(row.raw, line);
});
