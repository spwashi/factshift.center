import test from 'node:test';
import assert from 'node:assert/strict';
import { readLine as readSlots, writeLine } from '../src/js/vendor/spw-reader/reader.min.js';
import {
  actingMarks,
  crossingSaid,
  impliedClosers,
  isPostfixJoin,
  nestingOf,
  openFormOf,
  postfixMarksOf,
  readLine,
} from '../src/js/modes/spw/open-forms.ts';

const sidesOfJoin = line => {
  const { compound, source } = readSlots(line);
  return compound && { mark: compound.mark, spaced: compound.spaced, leftJoined: Boolean(compound.left.compound), right: source.slice(compound.right.start, compound.right.end) };
};

test('an open container leaves its closer implied', () => {
  assert.equal(impliedClosers('spwashi['), ']');
  assert.equal(impliedClosers('a{b['), ']}');
  assert.equal(impliedClosers('spwashi[29]'), '');
  assert.equal(impliedClosers('a[b}'), null);
  assert.equal(impliedClosers('x -> y'), '', 'an arrow head is not a closer');
});

test('spwashi[ is spwashi with its mode open and nothing in it yet', () => {
  assert.deepEqual(openFormOf('spwashi['), { closed: 'spwashi[]', closers: ']', slot: 'mode', empty: true });
});

test('spwashi[29 holds 29 in its open mode', () => {
  assert.deepEqual(openFormOf('spwashi[29'), { closed: 'spwashi[29]', closers: ']', slot: 'mode', empty: false });
});

test('every container can be left open', () => {
  assert.equal(openFormOf('home{').slot, 'body');
  assert.equal(openFormOf('x(').slot, 'scene');
  assert.equal(openFormOf('x<a').slot, 'concept');
  assert.equal(openFormOf('a{b[').slot, 'body', 'the open slot is the one at the line\'s own level');
});

test('a line read whole, or one closers would not mend, is not open', () => {
  assert.equal(openFormOf('spwashi[29]'), null);
  assert.equal(openFormOf('spwashi[29].count'), null);
  assert.equal(openFormOf('a[b}'), null);
});

test('marks after an expression are its postfix marks, not unread text', () => {
  assert.equal(postfixMarksOf(readLine('home{a}?').rest), '?');
  assert.equal(postfixMarksOf(readLine('[]!').rest), '!');
  assert.equal(postfixMarksOf(readLine('x -> y').rest), '');
  assert.equal(postfixMarksOf(' the garden'), '');
  assert.equal(postfixMarksOf('? '), '?', 'a space after the marks is not a word');
  assert.equal(postfixMarksOf(' ?'), '', 'a mark after a space stands apart');
});

test('a bare mark glued after an expression is postfix, not a join', () => {
  assert.equal(isPostfixJoin(sidesOfJoin('remember{rain}~!')), true);
  assert.equal(isPostfixJoin(sidesOfJoin('a~b')), false);
  assert.equal(isPostfixJoin(sidesOfJoin('a ~ b')), false);
  assert.equal(isPostfixJoin(sidesOfJoin('a~b~!')), false, 'a join on the left keeps the line a join');
  assert.equal(isPostfixJoin(sidesOfJoin('a{b}~!~?')), false);
});

test('glued prefix marks bind right to left, postfix marks left to right', () => {
  assert.equal(nestingOf('~!x'), '~(!(x))');
  assert.equal(nestingOf('x~!'), '!(~(x))');
  assert.equal(nestingOf('x'), 'x');
});

test('a word acts by its outermost mark on either side', () => {
  assert.equal(actingMarks(['~', '!'], []), '~!');
  assert.equal(actingMarks([], ['~', '!']), '!~');
  assert.equal(actingMarks([], []), '');
});

test('crossing a mark says what changes', () => {
  assert.equal(crossingSaid('=foo', 'foo='), '=foo to foo=: foo is now the subject its marks observe');
  assert.equal(crossingSaid('foo?', '?foo'), 'foo? to ?foo: foo is now the label its marks act on');
});

test('a word after a join keeps every mark that touches it', () => {
  const { compound } = readLine('wonder{a} @ ~&home[kept]{b, c}');
  assert.deepEqual([compound.mark, compound.left.word.text, compound.right.word.text, compound.right.slots.mode.text], ['@', 'wonder', '~&home', 'kept']);
  assert.equal(readLine('a @ ~ & home').compound.mark, '&', 'spaced marks still join');
  assert.equal(readLine('a @ b & home').compound.left.compound.mark, '@', 'and so does one between two words');
});

test('marks stacked before a word are its own, not a join with a bare mark', () => {
  for (const [line, word] of [['?^wonder[in mind]{a}', '?^wonder'], ['^^sky', '^^sky'], ['!~cut', '!~cut'], ['.^bed(noon)', '.^bed']]) {
    const reading = readLine(line);
    assert.equal(reading.compound, undefined, line);
    assert.equal(reading.word.text, word);
    assert.equal(reading.source.slice(reading.word.start, reading.word.end), word);
  }
  assert.equal(writeLine(readLine('?^wonder[in mind]{a}'), { slots: { word: '?^idea' } }), '?^idea[in mind]{a}');
});

test('two words joined stay joined, and so does a spaced mark', () => {
  assert.equal(readLine('garden@noon').compound.mark, '@');
  assert.equal(readLine('? ^ wonder').compound.mark, '^');
  const { compound } = readLine('?^dawn@garden');
  assert.equal(compound.mark, '@');
  assert.equal(compound.left.word.text, '?^dawn');
});

test('a part keeps its marks as the line it is would', () => {
  const [sky, tie] = readLine('garden{?^sky{sun}, bed@rain}').parts;
  assert.equal(sky.reading.word.text, '?^sky');
  assert.equal(tie.reading.compound.mark, '@');
});
