import test from 'node:test';
import assert from 'node:assert/strict';
import { refreshPullStarts, swallowsTap } from '../src/js/ui/gesture-claim.ts';

test('a pull from the header or the band under it can refresh', () => {
  const header = { headerTop: 0, headerBottom: 48, stageTop: 0, onControl: false, onNode: false, inSvg: false, side: false };
  assert.equal(refreshPullStarts({ ...header, clientY: 24 }), true);
  assert.equal(refreshPullStarts({ ...header, clientY: 24, onControl: true }), false);
  assert.equal(refreshPullStarts({
    clientY: 80, stageTop: 0, headerTop: 0, headerBottom: 48,
    onControl: false, onNode: false, inSvg: true, side: false,
  }), true);
  assert.equal(refreshPullStarts({
    clientY: 80, stageTop: 0, headerTop: 0, headerBottom: 48,
    onControl: false, onNode: true, inSvg: true, side: false,
  }), false);
  assert.equal(refreshPullStarts({
    clientY: 200, stageTop: 0, headerTop: 0, headerBottom: 48,
    onControl: false, onNode: false, inSvg: true, side: false,
  }), false);
});

test('a claim that never crosses its line leaves the tap', () => {
  assert.equal(swallowsTap({ pullCrossed: false, sideCrossed: false, scrubDeparted: false }), false);
});

test('a pull or a side step that crossed, or a scrub that left home, eats the tap', () => {
  assert.equal(swallowsTap({ pullCrossed: true, sideCrossed: false, scrubDeparted: false }), true);
  assert.equal(swallowsTap({ pullCrossed: false, sideCrossed: true, scrubDeparted: false }), true);
  assert.equal(swallowsTap({ pullCrossed: false, sideCrossed: false, scrubDeparted: true }), true);
});
