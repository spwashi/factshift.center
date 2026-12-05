import test from 'node:test';
import assert from 'node:assert/strict';
import { leadingActs, operatorForce } from '../src/ts/simulation/operator-physics.ts';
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
