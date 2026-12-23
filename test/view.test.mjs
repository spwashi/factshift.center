import test from 'node:test';
import assert from 'node:assert/strict';
import { MARK_FIGURES, figureOf } from '../src/ts/simulation/view/marks.ts';
import { edgeOf, lookOf, paperOf, ringSeats, runsOf, tabOf, tabSeat, widestRow, wordRows } from '../src/ts/simulation/view/slip.ts';
import { bracePath, braceWidth, vesselPath } from '../src/ts/simulation/view/braces.ts';

const numbers = path => [...path.matchAll(/-?\d+(?:\.\d+)?/g)].map(([n]) => Number(n));

test('each of the twelve marks has its own figure, inside its box', () => {
  assert.equal(Object.keys(MARK_FIGURES).join(''), '~?!*.^#@&=%$');
  assert.equal(new Set(Object.values(MARK_FIGURES).map(figure => figure.line)).size, 12);
  for (const figure of Object.values(MARK_FIGURES)) assert.ok(numbers(figure.line).every(n => Math.abs(n) <= 100), figure.name);
  assert.equal(figureOf('~').name, 'potential');
  assert.equal(figureOf('constructor'), undefined, 'a word is not a mark, whatever objects call it');
});

test('a line is drawn on paper, and everything else is a disc', () => {
  for (const role of ['word', 'part', 'scene', 'concept', 'charge', 'literal']) assert.equal(lookOf({ kind: `anatomy + ${role}`, name: 'garden' }), 'slip');
  assert.equal(lookOf({ kind: 'reading + word', name: 'garden' }), 'slip');
  assert.equal(lookOf({ kind: 'anatomy + part + resonant', name: 'rain' }), 'slip', 'a word that echoes is still a word');
  assert.equal(lookOf({ kind: 'anatomy + absent', name: 'garden' }), 'disc');
  assert.equal(lookOf({ kind: 'anatomy + before', name: '~' }), 'tab');
  assert.equal(lookOf({ kind: 'anatomy + word', name: '·' }), 'disc');
  assert.equal(lookOf({ kind: 'anatomy + word', name: 'a', braceRoot: true }), 'disc');
  assert.equal(lookOf({ kind: 'anatomy + mode', name: 'care', form: 'mode' }), 'disc');
  assert.equal(lookOf({ kind: 'nominal', name: 'garden' }), 'disc');
  assert.equal(lookOf({ name: 'garden' }), 'disc');
});

test('a slip fits its words, and a grown node gets more paper around the same type', () => {
  const small = paperOf(6, 1, 18, 20);
  assert.ok(small.w > 6 * 18 * 0.6 && small.h > 18);
  assert.ok(paperOf(12, 1, 18, 20).w - small.w >= 6 * 18 * 0.6 - 1, 'as many letters wider as it says');
  const grown = paperOf(6, 1, 18, 60);
  assert.ok(grown.h > small.h && grown.w > small.w);
});

test('tabs stand against the slip, nearest mark first, and touch it and each other', () => {
  const slip = { w: 120, h: 40 };
  const tab = tabOf(slip.h);
  assert.equal(tab.h, slip.h);
  const [near, far] = [tabSeat('before', 0, slip, tab), tabSeat('before', 1, slip, tab)];
  assert.equal(near + tab.w / 2, -slip.w / 2);
  assert.equal(far + tab.w / 2, near - tab.w / 2);
  assert.equal(tabSeat('after', 0, slip, tab), -near);
});

test('a line leaves a slip at its edge, not at a circle round it', () => {
  const slip = { w: 100, h: 40 };
  assert.deepEqual(edgeOf({ x: 0, y: 0 }, { x: 200, y: 0 }, slip), { x: 50, y: 0 });
  const below = edgeOf({ x: 0, y: 0 }, { x: 0, y: 200 }, slip, 4);
  assert.ok(below.x === 0 && Math.abs(below.y - 24) < 1e-9, 'four past the edge');
  assert.deepEqual(edgeOf({ x: 0, y: 0 }, { x: 10, y: 0 }, slip), { x: 10, y: 0 }, 'never past what it points at');
});

test('a name keeps its marks apart from its letters', () => {
  assert.deepEqual(runsOf('@rain'), [{ text: '@', tone: 'mark' }, { text: 'rain' }]);
  assert.deepEqual(runsOf('~#anchor').map(run => run.text), ['~', '#', 'anchor']);
  assert.deepEqual(runsOf('count?').map(run => run.text), ['count', '?']);
  assert.deepEqual(runsOf('look at ?harvest'), [{ text: 'look at ?harvest' }], 'a phrase is read whole');
  assert.deepEqual(runsOf('~'), [{ text: '~' }]);
  assert.deepEqual(runsOf('etc.'), [{ text: 'etc.' }], 'a full stop is not ground');
});

test('a mode sits on its word, and drops a row when the two are long', () => {
  assert.equal(wordRows('garden', '[care]').length, 1);
  const two = wordRows('conservatory', '[careful observation]');
  assert.equal(two.length, 2);
  assert.equal(widestRow(two), '[careful observation]'.length);
});

test('parts in common stand on the smallest ring that keeps every two apart', () => {
  for (const [n, w, h, room] of [[2, 90, 36, 480], [3, 90, 36, 480], [5, 90, 36, 480], [6, 170, 44, 480], [7, 80, 40, 320], [8, 120, 40, 344], [12, 90, 36, 480]]) {
    const seats = ringSeats(n, w, h, room);
    assert.equal(seats?.length, n, `${n} parts fit in ${room}`);
    seats.forEach((a, i) => seats.forEach((b, j) => {
      if (j <= i) return;
      assert.ok(Math.abs(a.x - b.x) >= w - 1 || Math.abs(a.y - b.y) >= h - 1, `${n} parts: ${i} over ${j}`);
    }));
    assert.ok(Math.max(...seats.map(seat => seat.y)) - Math.min(...seats.map(seat => seat.y)) < 420, `${n} parts stay on one screen`);
  }
  const row = ringSeats(2, 90, 36, 480);
  assert.ok(row[0].x < row[1].x && Math.abs(row[0].y - row[1].y) < 1e-9, 'two are a row, the first written first');
  assert.equal(ringSeats(6, 170, 44, 180), null, 'too narrow for a ring says so');
});

test('a container has the outline of its own pair, and is closed', () => {
  for (const pair of ['{', '[', '(', '<']) {
    const path = vesselPath(pair, 10, 20, 300, 120);
    const all = numbers(path);
    const [xs, ys] = [all.filter((_, i) => !(i % 2)), all.filter((_, i) => i % 2)];
    assert.ok(path.endsWith('Z') && Math.min(...ys) === 20 && Math.max(...ys) === 140, pair);
    assert.equal(Math.min(...xs) + Math.max(...xs), 320, `${pair} is as far in on the left as on the right`);
    assert.ok(path.startsWith(bracePath(pair, 'open', 10, 20, 120)), `${pair} begins with its opener`);
  }
});

test('a brace is as tall as what it holds, and its closer mirrors it', () => {
  for (const pair of ['{', '[', '(', '<']) {
    const open = numbers(bracePath(pair, 'open', 0, 0, 200));
    const close = numbers(bracePath(pair, 'close', 0, 0, 200));
    const ys = open.filter((_, i) => i % 2);
    assert.equal(Math.min(...ys), 0, pair);
    assert.equal(Math.max(...ys), 200, pair);
    const across = path => path.filter((_, i) => !(i % 2));
    assert.ok(across(close).every((x, i) => Math.abs(x + across(open)[i]) <= 0.11), pair);
  }
  assert.ok(braceWidth('{', 900) <= 22, 'a tall body does not grow a wide brace');
});
