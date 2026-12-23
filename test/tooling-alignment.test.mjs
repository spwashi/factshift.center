import test from 'node:test';
import assert from 'node:assert/strict';
import {
  outline,
  pivotsOf,
  readLine,
  readNumberForm,
  roles,
  spokenLine,
  SPOKEN_NAMES_SITE,
  writeLine,
} from '../src/js/vendor/spw-reader/reader.min.js';
import { RELATIONS, RELATION_COLORINDEX, relationOf } from '../src/js/simulation/edges/relations.ts';
import { OPERATORS } from '../src/js/modes/spw/operators.ts';
import { applyDimensionalForces, setDimensionalForceStrength } from '../src/ts/simulation/dimensional-forces.ts';
import { operatorForce } from '../src/ts/simulation/operator-physics.ts';
import { currentMark } from '../src/ts/simulation/stage-mark.ts';

test('reader.min.js pivotsOf, spokenLine, readNumberForm, outline, and roles work coherently', () => {
  const line = '!build[fast]{step ~> ship}(stage)<release>';
  const pivots = pivotsOf(line);
  assert.ok(Array.isArray(pivots) && pivots.length > 0);
  assert.ok(pivots.some(p => p.kind === 'side' && p.status === 'read'));

  const spoken = spokenLine(line, { names: SPOKEN_NAMES_SITE });
  assert.equal(spoken.unread, 0);
  assert.ok(spoken.text.length > 0);

  const edited = writeLine(readLine(line), { slots: { mode: 'steady' } });
  assert.equal(edited, '!build[steady]{step ~> ship}(stage)<release>');

  assert.equal(readNumberForm('3/5').kind, 'ratio');
  assert.ok(Array.isArray(outline(line)));
  assert.ok(Array.isArray(roles(line)));
});

test('OPERATORS registry covers all 12 canonical operators with siteType, family, and colorindex', () => {
  assert.equal(OPERATORS.length, 12);
  for (const op of OPERATORS) {
    assert.ok(op.sigil.length > 0);
    assert.ok(op.name.length > 0);
    assert.ok(op.siteType.length > 0);
    assert.ok(['inquiry', 'operative', 'grounding', 'relational', 'resonance'].includes(op.family), op.family);
    assert.equal(typeof op.colorindex, 'number');
  }
});

test('RELATIONS and RELATION_COLORINDEX distinguish relays, binds, accesses, and follows', () => {
  assert.notEqual(RELATIONS.accesses.way, RELATIONS.follows.way, 'an order points the way it goes; an access does not');
  assert.notEqual(RELATIONS.relays.dash, RELATIONS.follows.dash);
  assert.notEqual(RELATIONS.binds.dash, RELATIONS.holds.dash);
  assert.equal(relationOf({ kind: 'relays', source: 0, target: 1 }), 'relays');
  assert.equal(relationOf({ kind: 'binds', source: 0, target: 1 }), 'binds');
  assert.notEqual(RELATION_COLORINDEX.relays, RELATION_COLORINDEX.holds);
  assert.notEqual(RELATION_COLORINDEX.binds, RELATION_COLORINDEX.holds);
});

test('dimensional-forces respect settled alpha cutoff and explicit center in headless runs', () => {
  setDimensionalForceStrength('entropy', 1);
  setDimensionalForceStrength('force', 1);
  setDimensionalForceStrength('signal', 1);
  setDimensionalForceStrength('creation', 1);

  const node = {
    x: 100,
    y: 100,
    vx: 0,
    vy: 0,
    dimensions: { entropy: 2, force: 2, signal: 2, creation: 2 },
  };
  applyDimensionalForces([node], 0.01, { x: 400, y: 300 });
  // At settled alpha (< 0.02), entropy/force/signal do not inject jitter; creation still pulls toward center.
  assert.ok(node.vx > 0 && node.vy > 0);

  const settledNoiseNode = { x: 400, y: 300, vx: 0, vy: 0, dimensions: { entropy: 5, force: 5, signal: 5 } };
  applyDimensionalForces([settledNoiseNode], 0.01, { x: 400, y: 300 });
  assert.equal(settledNoiseNode.vx, 0);
  assert.equal(settledNoiseNode.vy, 0);

  setDimensionalForceStrength('entropy', 0);
  setDimensionalForceStrength('force', 0);
  setDimensionalForceStrength('signal', 0);
  setDimensionalForceStrength('creation', 0);
});

test('operatorForce applies #, &, and $ physics coherently without mutating pinned nodes', () => {
  const hashNode = { name: '#ring', x: 500, y: 340, vx: 0, vy: 0 };
  const s1 = { name: '&alpha', x: 100, y: 100, vx: 0, vy: 0 };
  const s2 = { name: '&beta', x: 300, y: 100, vx: 0, vy: 0 };
  const dollar = { name: '$mass', x: 200, y: 200, vx: 10, vy: 0 };
  const pinned = { name: '$pinned', x: 200, y: 200, vx: 0, vy: 0, fx: 200, fy: 200 };

  operatorForce([hashNode, s1, s2, dollar, pinned], 1.0, { x: 400, y: 300 });

  assert.ok(hashNode.vx !== 0 || hashNode.vy !== 0);
  assert.ok(s1.vx > 0, '&alpha should pull toward subject centroid at x=200');
  assert.ok(s2.vx < 0, '&beta should pull toward subject centroid at x=200');
  assert.ok(dollar.vx < 10 && dollar.vy > 0, '$mass should damp horizontal velocity and settle downward');
  assert.equal(pinned.vx, 0);
  assert.equal(pinned.vy, 0);
});

test('stage-mark bottomGuard protects mobile bottom chrome below the line box', () => {
  const phone = { x: 0, y: 0, width: 390, height: 800 };
  const tightBelow = [{ id: 'anatomy-root', x: 20, y: 100, width: 350, height: 610 }];
  // 800 - 710 = 90 below; on mobile (width 390) bottomGuard=64 leaves 26 < 40 => returns center.
  const narrowTight = currentMark(tightBelow, phone, [195, 400]);
  assert.equal(narrowTight.name, 'center');

  // With sufficient space below (800 - 650 = 150, minus 64 guard = 86 >= 40), waits down center safely above bottom chrome.
  const spaciousBelow = [{ id: 'anatomy-root', x: 20, y: 100, width: 350, height: 550 }];
  const narrowRoom = currentMark(spaciousBelow, phone, [195, 400]);
  assert.equal(narrowRoom.name, 'down center');
  assert.ok(narrowRoom.y < 800 - 64);
});
