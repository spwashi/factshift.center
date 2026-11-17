import test from 'node:test';
import assert from 'node:assert/strict';
import { readLine } from '../src/js/vendor/spw-reader/reader.min.js';
import {
  computeSlideDelta,
  directionSigil,
  formatSpwReceipt,
  formatStepExpression,
  inferHotkeySpec,
  summarizeSkillTree,
} from '../src/js/ui/interaction-tree.ts';

test('directionSigil maps gesture axes onto Spw operator algebra', () => {
  assert.equal(directionSigil('left'), '~');
  assert.equal(directionSigil('right'), '!');
  assert.equal(directionSigil('up'), '^');
  assert.equal(directionSigil('down'), '#>');
  assert.equal(directionSigil('tap'), '.');
  assert.equal(directionSigil('hold'), '?');
});

test('computeSlideDelta supports bidirectional scrubbing with wrap and clamp', () => {
  // Wrapping (e.g. [...] multi-verb row cycle)
  assert.deepEqual(computeSlideDelta(0, 30, 5, 2, true), { offset: 0, nextIndex: 2 });
  assert.deepEqual(computeSlideDelta(65, 30, 5, 2, true), { offset: 2, nextIndex: 4 });
  assert.deepEqual(computeSlideDelta(95, 30, 5, 2, true), { offset: 3, nextIndex: 0 });
  assert.deepEqual(computeSlideDelta(-65, 30, 5, 1, true), { offset: -2, nextIndex: 4 });

  // Clamping (e.g. bounded vertical card/control steps)
  assert.deepEqual(computeSlideDelta(200, 32, 4, 2, false), { offset: 6, nextIndex: 3 });
  assert.deepEqual(computeSlideDelta(-200, 32, 4, 1, false), { offset: -6, nextIndex: 0 });

  // Boundary guards
  assert.deepEqual(computeSlideDelta(40, 30, 0, 0, true), { offset: 0, nextIndex: 0 });
  assert.deepEqual(computeSlideDelta(40, 0, 4, 1, true), { offset: 0, nextIndex: 1 });
});

test('formatStepExpression renders valid, parseable Spw expressions for all 3 tool tree levels', () => {
  const cases = [
    [formatStepExpression({ level: 0, mode: 'spw' }), '@spw'],
    [formatStepExpression({ level: 1, mode: 'spw', menuItem: 'reflex', index: 0, count: 9 }), '#>tools[1/9]{@reflex}'],
    [formatStepExpression({ level: 2, mode: 'node', card: 'feel', index: 1, count: 4 }), '@node[feel](2/4)'],
    [formatStepExpression({ level: 3, mode: 'node', card: 'feel', control: 'slack', index: 2, count: 5 }), '@node[feel]{!slack}(3/5)'],
    [formatStepExpression({ level: 3, mode: 'spw', control: 'run' }), '@spw{!run}'],
  ];
  for (const [actual, expected] of cases) {
    assert.equal(actual, expected);
    assert.equal(readLine(actual).whole, true, `${actual} parses cleanly with readLine`);
  }
});

test('inferHotkeySpec and formatSpwReceipt preserve explicit expressions and declined guards', () => {
  const explicit = inferHotkeySpec({
    family: 'forces',
    title: 'link force off',
    hasState: true,
    index: 0,
    count: 9,
    spw: '%link',
  });
  assert.equal(explicit.sigil, '%');
  assert.equal(explicit.expr, '%link ~1/9');
  assert.equal(explicit.consequence, 'toggle');
  assert.equal(formatSpwReceipt(explicit, 'link force off', false), '%link ~1/9 · link force off');

  const destructive = inferHotkeySpec({
    family: 'store',
    title: 'empty node cache',
    hasState: false,
    index: 2,
    count: 4,
    spw: '!clear',
  });
  assert.equal(formatSpwReceipt(destructive, 'empty node cache', true), '~ empty node cache · held');

  const fallbackSelection = inferHotkeySpec({
    family: 'selection',
    title: 'linked in a row',
    index: 0,
    count: 16,
  });
  assert.equal(fallbackSelection.sigil, '&');
  assert.equal(fallbackSelection.consequence, 'commit');
});

test('summarizeSkillTree partitions mastery into handle, menu, and ground branches', () => {
  const summary = summarizeSkillTree(
    6,
    ['focal:tap', 'lens:right', 'menu:left', 'frame:down'],
    ['focal:tap', 'focal:drag', 'lens:right', 'menu:left', 'tile:right', 'frame:down'],
  );
  assert.equal(summary.found, 4);
  assert.equal(summary.total, 6);
  assert.deepEqual(summary.branches, [
    { branch: 'handle', sigil: '@', found: 2, total: 3 },
    { branch: 'menu', sigil: '#>', found: 1, total: 2 },
    { branch: 'ground', sigil: '.', found: 1, total: 1 },
  ]);
});
