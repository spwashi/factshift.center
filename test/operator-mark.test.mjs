import test from 'node:test';
import assert from 'node:assert/strict';
import { leadingActs, leadingParticle, operatorForce } from '../src/ts/simulation/operator-physics.ts';
import { glyphClassAt, glyphsOfClass } from '../src/js/vendor/spw-reader/reader.min.js';

const at = () => ({ x: 0, y: 0, vx: 0, vy: 0 });

test('a word shown bare still moves by the mark that leads it', () => {
  const written = { ...at(), name: '^board' };
  const seated = { ...at(), name: 'board', mark: '^' };
  operatorForce([written], 1, { x: 0, y: 0 });
  operatorForce([seated], 1, { x: 0, y: 0 });
  assert.ok(written.vy < 0);
  assert.equal(seated.vy, written.vy);
});

test('a seat carries no operator of its own', () => {
  const seat = { ...at(), name: '^', mark: '' };
  operatorForce([seat], 1, { x: 0, y: 0 });
  assert.equal(seat.vy, 0);
});

test('a doubled act is two acts: ^^ lifts twice as far as ^', () => {
  const once = { ...at(), name: 'board', mark: '^' };
  const twice = { ...at(), name: 'board', mark: '^^' };
  operatorForce([once], 1, { x: 0, y: 0 });
  operatorForce([twice], 1, { x: 0, y: 0 });
  assert.equal(twice.vy, once.vy * 2);
});

test('glued acts each act: $% is grounded and measured', () => {
  assert.deepEqual(leadingActs({ name: 'plan', mark: '$%' }), ['$', '%']);
  const grounded = { ...at(), name: 'ground', mark: '$%' };
  const level = { ...at(), y: 40, name: 'level', mark: '%' };
  operatorForce([grounded, level], 1, { x: 0, y: 0 });
  assert.ok(grounded.vy > 0, 'the $ settles it');
  assert.ok(level.vy < 0, 'the % levels it with the other measured node');
});

test('acts stop at the word, at a bound, and after three', () => {
  assert.deepEqual(leadingActs({ name: '~>next' }), ['~']);
  assert.deepEqual(leadingActs({ name: '^[mode]' }), ['^']);
  assert.deepEqual(leadingActs({ name: '!!!!!!go' }), ['!', '!', '!']);
  assert.deepEqual(leadingActs({ name: 'word^' }), []);
});

test('the workbench distinguishes a leading act from the same glyph between words', () => {
  assert.equal(glyphClassAt('.', 'before'), 'act');
  assert.equal(glyphClassAt('.', 'between'), 'join');
  assert.equal(glyphClassAt('~', 'before'), 'act');
  assert.equal(glyphClassAt('~', 'between'), 'join');
  assert.ok(glyphsOfClass('act').includes('^'));
  assert.deepEqual(leadingActs({ name: 'a.b' }), []);
  assert.deepEqual(leadingActs({ name: '.a' }), ['.']);
});

test('a particle is one bound state, not # and a stray mark', () => {
  assert.deepEqual(glyphsOfClass('particle'), ['#>', '#:', '#!', '~#']);
  for (const [name, particle] of [['#>here', '#>'], ['#:lens', '#:'], ['#!look', '#!'], ['~#note', '~#']]) {
    assert.deepEqual(leadingActs({ name }), [], `${name} has no act`);
    assert.equal(leadingParticle({ name }), particle);
  }
  // Acts written before a particle still act; # alone is still the vibration act.
  assert.deepEqual(leadingActs({ name: '^#>here' }), ['^']);
  assert.equal(leadingParticle({ name: '^#>here' }), '#>');
  assert.deepEqual(leadingActs({ name: '#tone' }), ['#']);
  assert.equal(leadingParticle({ name: '#tone' }), undefined);
});

test('an anchor keeps its seat and the heat barely moves it', () => {
  const seat = { x: 0, y: 0, strength: 0.2 };
  const anchor = { x: 40, y: 0, vx: 10, vy: 0, name: '#>here', anchor: { ...seat } };
  const plain = { x: 40, y: 0, vx: 10, vy: 0, name: 'here', anchor: { ...seat } };
  operatorForce([anchor, plain], 1, { x: 0, y: 0 });
  assert.equal(plain.vx, 10, 'a bare word gets no force from its lead');
  assert.ok(anchor.vx < plain.vx / 2, 'drawn back to its seat and its drift damped');
  assert.ok(anchor.vx < 0, 'it heads home, against its drift');
});

test('a focus leans to the middle and keeps room; a lens and a stance move nothing', () => {
  const focus = { x: 100, y: 0, vx: 0, vy: 0, name: '#!look' };
  const near = { x: 120, y: 0, vx: 0, vy: 0, name: 'near' };
  operatorForce([focus, near], 1, { x: 0, y: 0 });
  assert.ok(focus.vx < 0, 'toward the middle');
  assert.ok(near.vx > 0, 'a near neighbour is given room');
  for (const name of ['#:lens', '~#note']) {
    const node = { x: 100, y: 0, vx: 0, vy: 0, name, anchor: { x: 0, y: 0, strength: 0.2 } };
    const by = { x: 110, y: 0, vx: 0, vy: 0, name: 'by' };
    operatorForce([node, by], 1, { x: 0, y: 0 });
    assert.deepEqual([node.vx, node.vy, by.vx, by.vy], [0, 0, 0, 0], `${name} marks without moving`);
  }
});
