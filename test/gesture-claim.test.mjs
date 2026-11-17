import test from 'node:test';
import assert from 'node:assert/strict';
import { swallowsTap } from '../src/js/ui/gesture-claim.ts';

test('a claim that never crosses its line leaves the tap', () => {
  assert.equal(swallowsTap({ pullCrossed: false, sideCrossed: false, scrubDeparted: false }), false);
});

test('a pull or a side step that crossed, or a scrub that left home, eats the tap', () => {
  assert.equal(swallowsTap({ pullCrossed: true, sideCrossed: false, scrubDeparted: false }), true);
  assert.equal(swallowsTap({ pullCrossed: false, sideCrossed: true, scrubDeparted: false }), true);
  assert.equal(swallowsTap({ pullCrossed: false, sideCrossed: false, scrubDeparted: true }), true);
});
