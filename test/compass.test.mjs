import test from 'node:test';
import assert from 'node:assert/strict';
import { bodyFlick, breadthOf, depthOf, sectorOf } from '../src/js/ui/compass.ts';
import { resolveFrameContext } from '../src/js/ui/frame-context.ts';

// Screen moves: y grows downward, so a finger going up has dy < 0.
const R = 60;
const moves = {
  '→': [R, 0], '↗': [R, -R], '↑': [0, -R], '↖': [-R, -R],
  '←': [-R, 0], '↙': [-R, R], '↓': [0, R], '↘': [R, R],
};

test('eight sectors, counted from → toward ↑', () => {
  const expected = { '→': 0, '↗': 1, '↑': 2, '↖': 3, '←': 4, '↙': -3, '↓': -2, '↘': -1 };
  for (const [arrow, [dx, dy]] of Object.entries(moves)) assert.equal(sectorOf(dx, dy), expected[arrow], arrow);
});

test('inside a body, every flick keeps the compass sign', () => {
  const acts = Object.fromEntries(Object.entries(moves).map(([arrow, [dx, dy]]) => [arrow, bodyFlick('inside', dx, dy)]));
  assert.deepEqual(acts, {
    '→': 'part-before', '←': 'part-after',
    '↑': 'strata-in', '↓': 'strata-out',
    '↗': 'frame-in', '↙': 'frame-out',
    '↖': 'select-parts', '↘': 'edit-written',
  });
  // Whatever leans up goes in or toward more; whatever leans down comes out or toward the written form.
  for (const [arrow, act] of Object.entries(acts)) {
    if (act.endsWith('-in')) assert.equal(depthOf(moves[arrow][1]), 'in', arrow);
    if (act.endsWith('-out')) assert.equal(depthOf(moves[arrow][1]), 'out', arrow);
    if (act.endsWith('-before')) assert.equal(breadthOf(moves[arrow][0]), 'before', arrow);
    if (act.endsWith('-after')) assert.equal(breadthOf(moves[arrow][0]), 'after', arrow);
  }
});

test('from a side edge inward is the sibling body, the opener side before', () => {
  assert.equal(bodyFlick('left', R, 4), 'sibling-before');
  assert.equal(bodyFlick('right', -R, 4), 'sibling-after');
  // Outward from an edge, or along it, is read as from inside.
  assert.equal(bodyFlick('left', -R, 4), 'part-after');
  assert.equal(bodyFlick('right', 4, -R), 'strata-in');
});

test('the frame and a body agree: up goes in, down comes out, rightward brings what came before', () => {
  const framed = resolveFrameContext({
    activeMenu: 'none', openMode: 'spw', modeOrder: ['spw'], canvasNodeCount: 5, selectedCount: 0,
    inEnteredFrame: false, hasDocThread: false, canConceptBack: true, canConceptForward: true, keptFrames: 0,
    framedBodyName: 'garden', hasParentBody: true, hasInnerBody: true,
  });
  // A frame swipe is named for where the finger goes: up is dy < 0.
  assert.equal(framed.actions.up.id, 'doc:in-body');
  assert.equal(depthOf(moves['↑'][1]), 'in');
  assert.equal(framed.actions.down.id, 'doc:out-body');
  assert.equal(depthOf(moves['↓'][1]), 'out');
  assert.equal(framed.actions.right.id, 'doc:prev-body');
  assert.equal(bodyFlick('inside', ...moves['→']), 'part-before');
  // A body's depth diagonals share the frame's vertical sign.
  assert.equal(depthOf(moves['↗'][1]), 'in');
  assert.equal(bodyFlick('inside', ...moves['↗']), 'frame-in');
  assert.equal(depthOf(moves['↙'][1]), 'out');
  assert.equal(bodyFlick('inside', ...moves['↙']), 'frame-out');
});
