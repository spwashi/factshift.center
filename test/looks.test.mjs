import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { LOOK_CHOICES, inLook, readLook, sayLook } from '../src/ts/simulation/view/looks.ts';
import { PHOTO_TABLES } from '../src/ts/simulation/view/tables.ts';
import { LAYOUT_MODES } from '../src/ts/simulation/layout-profile.ts';

const first = Object.fromEntries(Object.entries(LOOK_CHOICES).map(([choice, words]) => [choice, words[0]]));

test('no word belongs to two choices, so a look can be said in any order', () => {
  const words = Object.values(LOOK_CHOICES).flat();
  assert.equal(new Set(words).size, words.length);
  assert.deepEqual(readLook('typeset.husk.mat'), readLook('mat, husk typeset'));
});

test('a look is said in as few words as it takes, and read back whole', () => {
  assert.equal(sayLook(first), 'bench', 'the optical bench default still has a single-word name');
  const look = { ...first, table: 'husk', frame: 'open', layout: 'typeset' };
  assert.equal(sayLook(look), 'husk.open.typeset');
  assert.deepEqual({ ...first, ...readLook(sayLook(look)) }, look);
});

test('what a look does not name, or nobody knows, changes nothing', () => {
  assert.deepEqual(readLook('husk'), { table: 'husk' });
  assert.deepEqual(readLook('constructor.velvet..'), {});
  assert.deepEqual(readLook(''), {});
});

test('an address draws what it did, in the look it is given', () => {
  const address = 'https://example.org/?spw=garden%7Bsoil%7D&look=shell';
  assert.equal(inLook(address, { ...first, table: 'husk', frame: 'open' }), 'https://example.org/?spw=garden%7Bsoil%7D&look=husk.open');
});

test('every layout can be said, and every photographic table is in the strip of pictures', () => {
  assert.deepEqual([...LOOK_CHOICES.layout].sort(), [...LAYOUT_MODES].sort());
  // A picture is 216 by 144: a column for each photographic table, bare over matted.
  const strip = readFileSync(new URL('../src/images/looks.webp', import.meta.url));
  assert.equal(strip.toString('latin1', 12, 16), 'VP8 ', 'a plain webp keeps its size where this reads it');
  assert.deepEqual([strip.readUInt16LE(26), strip.readUInt16LE(28)], [PHOTO_TABLES.length * 216, 288]);
});

test('optical disc, veil, and node/edge materials travel independently of raked lines', () => {
  const veil = { ...first, slips: 'veil' };
  assert.equal(sayLook(veil), 'bench.veil');
  assert.deepEqual({ ...first, ...readLook(sayLook(veil)) }, veil);
  const look = { ...first, table: 'focus', frame: 'mat', slips: 'glass', edges: 'brass', lines: 'raked' };
  assert.deepEqual({ ...first, ...readLook(sayLook(look)) }, look);
  assert.deepEqual(readLook('fiber.stitch'), { slips: 'fiber', edges: 'stitch' });
});
