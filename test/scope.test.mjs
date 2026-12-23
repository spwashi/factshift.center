import assert from 'node:assert/strict';
import test from 'node:test';
import { behind, leftBetween, putBack, wordsOf } from '../src/ts/spw/scope.ts';

const texts = (words) => words.map((word) => word.text);

test('a word that stops being said has left, with all it held', () => {
  const garden = 'garden[care]{seed: water, ^sky{sun, ?rain}, .bed{soil}}(spring)<harvest>';
  assert.deepEqual(texts(leftBetween(garden, 'garden[care]{seed: water, .bed{soil}}(spring)<harvest>')), ['^sky{sun, ?rain}'], 'one thing, not three');
  assert.deepEqual(texts(leftBetween(garden, garden)), []);
  assert.deepEqual(texts(leftBetween(garden, 'garden{sun, .bed{soil}}')), ['seed: water', '^sky', '?rain', 'spring', 'harvest'], 'what it held that is still said has stayed');
  assert.deepEqual(texts(leftBetween('wonder{a} @ home{b}', 'home{b}')), ['wonder{a}'], 'a side of a join');
  assert.deepEqual(texts(leftBetween('garden{rain}', 'garden{?rain}')), [], 'a mark does not make it another word');
  assert.deepEqual(texts(leftBetween('garden{rai}', 'garden{rain}')), [], 'nor does the next letter');
});

test('the latest to leave lies first, and what is said again comes out', () => {
  let lying = behind([], 'garden{rain, soil}', 'garden{soil}');
  lying = behind(lying, 'garden{soil}', 'garden{sun}');
  assert.deepEqual(texts(lying), ['soil', 'rain']);
  assert.deepEqual(texts(behind(lying, 'garden{sun}', 'garden{sun, *rain}')), ['soil']);
  assert.equal(behind([], `pack{${Array.from({ length: 20 }, (_, i) => `w${i}x`).join(', ')}}`, 'pack{none}').length, 12);
});

test('put back, a word goes where it was, or into the line when that is gone too', () => {
  const back = (line, before) => putBack(line, leftBetween(before, line)[0]);
  assert.equal(back('garden{sky{sun}, soil}', 'garden{sky{sun, ?rain}, soil}'), 'garden{sky{sun, ?rain}, soil}');
  assert.equal(back('garden[care]{soil}(noon)', 'garden[care]{soil, sky{sun}}(noon)'), 'garden[care]{soil, sky{sun}}(noon)');
  assert.equal(back('garden(noon)', 'garden{rain}(noon)'), 'garden{rain}(noon)', 'a word with no body gets one, ahead of its ( )');
  assert.equal(back('a{b} @ home{c}', 'a{b} @ home{c, d}'), 'a{b} @ home{c, d}');
  assert.equal(back('path{rough ~> fine}', 'path{rough ~> fine ~> locked}'), 'path{rough ~> fine ~> locked}', 'joined as its row is');
  assert.equal(back('garden{soil}', 'garden{soil}(noon)'), 'garden{soil}(noon)');
  assert.equal(putBack('kitchen{salt}', leftBetween('garden{sky{rain}}', 'kitchen{salt}')[0]), 'kitchen{salt, garden{sky{rain}}}');
  for (const [line, before] of [['garden{sky{sun}}', 'garden{sky{sun, rain}}'], ['garden{soil}<x>', 'garden{soil, sky{sun}}<x>']]) {
    assert.deepEqual(leftBetween(before, back(line, before)), [], 'and then nothing is missing');
  }
  assert.equal(wordsOf('{a, b}').length, 2);
});
