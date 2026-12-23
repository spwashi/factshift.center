import test from 'node:test';
import assert from 'node:assert/strict';
import { MARK_FIGURES, figureOf } from '../src/ts/simulation/view/marks.ts';
import { edgeOf, hangOf, isSubject, lookOf, marksBefore, paperOf, ringSeats, roomBefore, runsOf, setMarkLook, sheetOf, tabOf, tabSeat, widestRow, wordRows } from '../src/ts/simulation/view/slip.ts';
import { weigh } from '../src/ts/simulation/view/weight.ts';
import { clearRuns } from '../src/ts/simulation/view/gaps.ts';
import { braceLines, bracePath, braceWidth, vesselPath } from '../src/ts/simulation/view/braces.ts';

const numbers = path => [...path.matchAll(/-?\d+(?:\.\d+)?/g)].map(([n]) => Number(n));

test('each of the twelve marks has its own figure, inside its box', () => {
  assert.equal(Object.keys(MARK_FIGURES).join(''), '~?!*.^#@&=%$');
  assert.equal(new Set(Object.values(MARK_FIGURES).map(figure => figure.line)).size, 12);
  for (const figure of Object.values(MARK_FIGURES)) assert.ok(numbers(figure.line).every(n => Math.abs(n) <= 100), figure.name);
  assert.equal(figureOf('~').name, 'potential');
  assert.equal(figureOf('constructor'), undefined, 'a word is not a mark, whatever objects call it');
});

test('words are drawn on paper, and everything else is a disc', () => {
  for (const role of ['word', 'part', 'scene', 'concept', 'charge', 'literal']) assert.equal(lookOf({ kind: `anatomy + ${role}`, name: 'garden' }), 'slip');
  assert.equal(lookOf({ kind: 'reading + word', name: 'garden' }), 'slip');
  assert.equal(lookOf({ kind: 'anatomy + absent', name: 'garden' }), 'disc');
  assert.equal(lookOf({ kind: 'anatomy + before', name: '~' }), 'tab');
  assert.equal(lookOf({ kind: 'anatomy + word', name: '·' }), 'disc');
  assert.equal(lookOf({ kind: 'anatomy + word', name: '·', frame: 'care' }), 'slip', '[care] says something, so it is written');
  assert.deepEqual(wordRows('·', '[care]'), [[{ text: '[care]', tone: 'mode' }]]);
  assert.equal(lookOf({ kind: 'anatomy + word', name: 'a', braceRoot: true }), 'disc');
  assert.equal(lookOf({ kind: 'anatomy + mode', name: 'care', form: 'mode' }), 'disc');
  assert.equal(lookOf({ kind: 'nominal', name: 'garden' }), 'disc');
  assert.equal(lookOf({ name: 'garden' }), 'slip', 'a loose word is a slip of its own');
  assert.equal(lookOf({ name: 'what the garden is for' }), 'slip');
  for (const name of ['node:3', 'seed:0', '*', '', undefined]) assert.equal(lookOf({ name }), 'disc', `${name} says nothing yet`);
  assert.equal(lookOf({ name: 'garden', image: { href: 'data:,' } }), 'slip', 'a word with a picture is a print (pictures.test.mjs)');
});

test('a slip fits its words, and a grown node gets more paper around the same type', () => {
  const small = paperOf(6, 1, 18, 20);
  assert.ok(small.w > 6 * 18 * 0.6 && small.h > 18);
  assert.ok(paperOf(12, 1, 18, 20).w - small.w >= 6 * 18 * 0.6 - 1, 'as many letters wider as it says');
  const grown = paperOf(6, 1, 18, 60);
  assert.ok(grown.h > small.h && grown.w > small.w);
});

test('a list wears its marks before its bracket, and takes room only for those', () => {
  assert.equal(marksBefore('$%[ ] list'), '$%');
  for (const title of ['[ ]', 'pieces =', '. access', '~> path', '']) assert.equal(roomBefore(title), 0, title);
  assert.ok(roomBefore('#[ ]') > 10 && roomBefore('$%[ ]') > roomBefore('#[ ]'));
});

test('tabs stand against the slip, nearest mark first, and touch it and each other', () => {
  const slip = { w: 120, h: 40 };
  const tab = tabOf(slip.h, '^', 20);
  assert.equal(tab.h, slip.h);
  const [near, far] = [tabSeat('before', 0, slip, tab), tabSeat('before', tab.w, slip, tab)];
  assert.equal(near + tab.w / 2, -slip.w / 2);
  assert.equal(far + tab.w / 2, near - tab.w / 2);
  assert.equal(tabSeat('after', 0, slip, tab), -near);
});

test('a mark is a letter hung beside its word, a figure on a tab, or its plain name', () => {
  const lone = { kind: 'anatomy + word', name: '~' };
  const row = runsOf('?rain');
  const letters = hangOf(row);
  assert.ok(letters.before > 0.6 && letters.before < 1 && !letters.after, 'about one character off the paper');
  assert.equal(lookOf(lone), 'slip', 'a mark that is the whole word is written as one');
  const narrow = tabOf(40, '?', 20).w;
  try {
    setMarkLook('words');
    const named = runsOf('?rain');
    assert.deepEqual([named[0].text, named[0].mark, named.at(-1).text], ['wonder', '?', 'rain']);
    assert.ok(named[0].em < 1 && hangOf(named).before > letters.before);
    assert.ok(tabOf(40, '?', 20).w > narrow, 'the layout gives a name its room');
    setMarkLook('figures');
    assert.deepEqual(hangOf(runsOf('?rain')), { before: 0, after: 0 }, 'a figure is printed on the paper');
    assert.equal(tabOf(40, '?').w, 48);
    assert.equal(lookOf(lone), 'tab');
  } finally {
    setMarkLook('letters');
  }
  assert.deepEqual(hangOf(runsOf('~')), { before: 0, after: 0 });
  const paper = { w: 100, h: 30, hang: { before: 15, after: 5 } };
  assert.deepEqual(sheetOf(paper), { x: -35, w: 80 }, 'the slip is what is left between them');
});

test('a word weighs what it holds and how often it is said', () => {
  const node = (id, name, role = 'part') => ({ id: `anatomy:${id}`, name, kind: `anatomy + ${role}` });
  const line = [node('word', 'garden', 'word'), node('part0', 'sun'), node('part1', '?rain'), node('part2:word', 'bed', 'word'), node('part2:part0', 'soil'), node('part2:part1', '@rain'), node('part2:word:before0', '.', 'before'), node('part3', '*light')];
  const [garden, sun, rain, bed, soil, again, tab, light] = weigh(line);
  assert.equal(sun, 0, 'said once, holding nothing');
  assert.equal(tab, 0, 'a mark is not a word');
  assert.ok(garden > bed && bed > soil, 'the more it holds');
  assert.ok(rain > sun && rain === again, 'the same word said twice, whatever its marks');
  assert.ok(light > sun, 'value marks what carries weight');
  assert.ok(weigh([{ ...line[1], salience: 2 }])[0] > 0 && weigh([{ ...line[2], salience: 0.25 }])[0] === 0, 'a rule scales it');
  assert.ok(weigh(line).every(share => share >= 0 && share < 1));
  assert.deepEqual([isSubject(line[0]), isSubject(line[3]), isSubject(line[1])], [true, false, false], 'only the line\'s own word is its subject');
});

test('a line stops short of a word it would pass behind, and goes on past it', () => {
  const [from, to] = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
  assert.deepEqual(clearRuns(from, to, []), [[from, to]]);
  assert.deepEqual(clearRuns(from, to, [{ x: 40, y: -10, width: 20, height: 20 }], 4), [[from, { x: 36, y: 0 }], [{ x: 64, y: 0 }, to]]);
  assert.deepEqual(clearRuns(from, to, [{ x: 40, y: 20, width: 20, height: 20 }]), [[from, to]], 'beside it, not under it');
  assert.equal(clearRuns(from, to, [{ x: 30, y: -10, width: 20, height: 20 }, { x: 45, y: -10, width: 20, height: 20 }]).length, 2, 'two that overlap are one gap');
  assert.deepEqual(clearRuns(from, to, [{ x: -10, y: -10, width: 120, height: 20 }]), []);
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
  for (const [count, w] of [[0, 90], [0, -Infinity], [3, NaN]]) assert.equal(ringSeats(count, w, 36, 480), null, 'nothing to seat is no ring, and is said at once');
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

test('a brace read as short lines stays on its stroke, from its top to its bottom', () => {
  for (const pair of ['{', '[', '(', '<']) {
    for (const side of ['open', 'close']) {
      const lines = braceLines(pair, side, 100, 20, 200);
      const spots = [lines[0][0], ...lines.map(([, to]) => to)];
      const inward = spots.map(({ x }) => (side === 'open' ? x - 100 : 100 - x));
      assert.ok(inward.every(by => by >= -0.01 && by <= braceWidth(pair, 200) + 0.01), `${pair} ${side} is no wider than its brace`);
      assert.equal(spots[0].y, 20);
      assert.equal(Math.round(spots.at(-1).y), 220);
      lines.slice(1).forEach(([from], i) => assert.deepEqual(from, lines[i][1], 'one after another'));
    }
  }
});
