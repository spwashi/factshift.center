import assert from 'node:assert/strict';
import test from 'node:test';
import { DEPTH_WORDS, depthOfPath, foldsAtDepth, foldsAway, reachOf } from '../src/ts/simulation/depth-reach.ts';

test('a body sits as deep as the parts it is inside; a compound side and a file map line start at the top', () => {
  assert.equal(depthOfPath('anatomy'), 0);
  assert.equal(depthOfPath('anatomy:part1'), 1);
  assert.equal(depthOfPath('anatomy:part1:part0'), 2);
  assert.equal(depthOfPath('anatomy:b'), 0, "a compound side's own body");
  assert.equal(depthOfPath('world:L3:part2'), 1, 'a line in the file map');
});

test('the depth folds bodies as deep as it or deeper, never a question, and all levels folds none', () => {
  assert.equal(foldsAtDepth('anatomy:part1:part0', 'seed', Infinity), false, 'all levels');
  assert.equal(foldsAtDepth('anatomy:part1', 'bed', 2), false, 'one level in, two drawn');
  assert.equal(foldsAtDepth('anatomy:part1:part0', 'seed', 2), true, 'two levels in, two drawn');
  assert.equal(foldsAtDepth('anatomy:part1', 'bed', 1), true, 'one level drawn: the parts, not their bodies');
  assert.equal(foldsAtDepth('anatomy', 'garden', 1), false, "the line's own body is always drawn");
  assert.equal(foldsAtDepth('anatomy:part1:part0', '?why', 1), false, 'a question stays open');
  assert.equal(foldsAway('?why'), false);
});

test('a depth is a word: all, two or one levels drawn, and a word it does not know draws all', () => {
  assert.deepEqual(DEPTH_WORDS, ['all', 'two', 'one']);
  assert.deepEqual(DEPTH_WORDS.map(reachOf), [Infinity, 2, 1]);
  assert.equal(reachOf(''), Infinity);
  assert.equal(reachOf('2'), Infinity, 'an old stored number reads as all');
});

test('the settings line knows the same words as the reading', async () => {
  const { DEPTH_CHOICES, REFERENCES_CHOICES } = await import('../src/ts/memory/settings-doc.ts');
  const { REFERENCE_READINGS } = await import('../src/ts/simulation/references.ts');
  assert.deepEqual(DEPTH_CHOICES, DEPTH_WORDS);
  assert.deepEqual(REFERENCES_CHOICES, [...REFERENCE_READINGS]);
});
