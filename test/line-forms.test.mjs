import test from 'node:test';
import assert from 'node:assert/strict';
import { formOf, isContour } from '../src/js/modes/spw/line-forms.ts';

test('plain words read as prose, punctuation and all', () => {
  assert.equal(formOf('hello there').kind, 'prose');
  assert.equal(formOf('hello there.').kind, 'prose');
  assert.equal(formOf('soil, water, and time.').kind, 'prose');
});

test('a mark that starts a word makes an operation, not a sentence', () => {
  assert.notEqual(formOf('!save the garden').kind, 'prose');
  assert.notEqual(formOf('look at ?harvest').kind, 'prose');
});

test('the words after an operation are its contour', () => {
  assert.ok(isContour('the garden'));
  assert.ok(isContour("the bed's edge, mostly."));
  assert.ok(!isContour('{more}'));
  assert.ok(!isContour('~drift'));
});
