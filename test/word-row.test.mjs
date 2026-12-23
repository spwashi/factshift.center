import assert from 'node:assert/strict';
import test from 'node:test';
import { layWord, rowRound } from '../src/ts/simulation/view/word-row.ts';

const room = { left: 0, right: 390, bottom: 800, line: 32 };
const word = { w: 60, h: 32 };
const note = { w: 270, h: 50 };

test('words are laid side by side, in the order they are written', () => {
  const first = layWord(rowRound(110, 400, word.w), word, room);
  assert.deepEqual([first.x, first.y], [110, 400], 'the first is laid where the hand asked');
  const second = layWord(first.next, word, room);
  assert.equal(second.y, 400);
  assert.ok(second.x - first.x > word.w, 'no word is laid on the last one');
});

test('a word with no room beside the others begins a row of its own', () => {
  let laid = layWord(rowRound(110, 400, word.w), word, room);
  laid = layWord(laid.next, word, room);
  const long = layWord(laid.next, note, room);
  assert.ok(long.y - note.h / 2 > 400 + word.h / 2, 'clear of the row above');
  assert.ok(long.x + note.w / 2 <= room.right && long.x - note.w / 2 >= room.left, 'and all of it on the table');
});

test('a row below stands clear of the tallest slip above it', () => {
  const tall = layWord(rowRound(190, 400, note.w), note, room);
  const under = layWord(tall.next, word, room);
  assert.ok(under.y - word.h / 2 > 400 + note.h / 2);
});

test('the writing ends where the table does', () => {
  assert.equal(layWord(rowRound(190, 780, note.w), note, room).next, null);
});
