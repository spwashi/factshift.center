import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { LOOK_CHOICES, inLook, readLook, sayLook } from '../src/ts/simulation/view/looks.ts';
import { LAYOUT_MODES } from '../src/ts/simulation/layout-profile.ts';

const first = Object.fromEntries(Object.entries(LOOK_CHOICES).map(([choice, words]) => [choice, words[0]]));

test('no word belongs to two choices, so a look can be said in any order', () => {
  const words = Object.values(LOOK_CHOICES).flat();
  assert.equal(new Set(words).size, words.length);
  assert.deepEqual(readLook('typeset.husk.mat'), readLook('mat, husk typeset'));
});

test('a look is said in as few words as it takes, and read back whole', () => {
  assert.equal(sayLook(first), 'plaster', 'the look a new visitor gets still has a name');
  const look = { ...first, table: 'husk', frame: 'mat', layout: 'typeset' };
  assert.equal(sayLook(look), 'husk.mat.typeset');
  assert.deepEqual({ ...first, ...readLook(sayLook(look)) }, look);
});

test('what a look does not name, or nobody knows, changes nothing', () => {
  assert.deepEqual(readLook('husk'), { table: 'husk' });
  assert.deepEqual(readLook('constructor.velvet..'), {});
  assert.deepEqual(readLook(''), {});
});

test('an address draws what it did, in the look it is given', () => {
  const address = 'https://example.org/?spw=garden%7Bsoil%7D&look=shell';
  assert.equal(inLook(address, { ...first, table: 'husk', frame: 'mat' }), 'https://example.org/?spw=garden%7Bsoil%7D&look=husk.mat');
});

test('every layout can be said, and every table is in the strip of pictures', () => {
  assert.deepEqual([...LOOK_CHOICES.layout].sort(), [...LAYOUT_MODES].sort());
  // A picture is 216 by 144: a column for each table, and a row bare and a row in its mat.
  const strip = readFileSync(new URL('../src/images/looks.webp', import.meta.url));
  assert.equal(strip.toString('latin1', 12, 16), 'VP8 ', 'a plain webp keeps its size where this reads it');
  assert.deepEqual([strip.readUInt16LE(26), strip.readUInt16LE(28)], [LOOK_CHOICES.table.length * 216, 288]);
});

test('node and edge materials travel independently of raked lines', () => {
  const look = { ...first, table: 'focus', frame: 'mat', slips: 'glass', edges: 'brass', lines: 'raked' };
  assert.deepEqual({ ...first, ...readLook(sayLook(look)) }, look);
  assert.deepEqual(readLook('fiber.stitch'), { slips: 'fiber', edges: 'stitch' });
});
