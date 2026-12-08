import test from 'node:test';
import assert from 'node:assert/strict';
import { bracePosture, sceneLeans } from '../src/js/modes/spw/brace-posture.ts';
import { markSeat } from '../src/ts/simulation/particle-orientation.ts';

test('a brace has an operational position, and a scene leans only through a concept', () => {
  assert.equal(bracePosture('body', false), 'holds');
  assert.equal(bracePosture('scene', false), 'applies');
  assert.equal(bracePosture('mode', false), 'qualifies');
  assert.equal(bracePosture('concept', false), 'primes');
  assert.equal(bracePosture('concept', true), 'leads');
  assert.equal(sceneLeans(['word', 'concept', 'scene', 'definition']), true);
  assert.equal(sceneLeans(['concept', 'word', 'definition', 'scene']), false);
  assert.equal(sceneLeans(['word', 'definition', 'scene', 'concept']), false);
});

test('an operational mark sits beside, above, or between, and does not frame', () => {
  assert.equal(markSeat('anchor-particle'), 'above');
  assert.equal(markSeat('focus-particle'), 'center');
  assert.equal(markSeat('lens-particle'), 'beside');
  assert.equal(markSeat('stance-particle'), 'gloss');
  assert.equal(markSeat('act-particle'), 'bridge');
  assert.equal(markSeat('labeled'), null);
});
