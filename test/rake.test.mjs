import assert from 'node:assert/strict';
import test from 'node:test';
import { rake } from '../src/ts/simulation/view/rake.ts';

const box = (x, y, width, height) => ({ x, y, width, height });
const word = (x, y, marks = '', width = 80, height = 30) => ({ box: box(x - width / 2, y - height / 2, width, height), marks });
/** Every place a line passes, close enough together that none is missed. */
const places = ({ lines }) => lines.flatMap(line => line.slice(1).flatMap((to, index) => {
  const from = line[index];
  const count = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 2));
  return Array.from({ length: count }, (_, at) => ({ x: from.x + ((to.x - from.x) * at) / count, y: from.y + ((to.y - from.y) * at) / count }));
}));
const isIn = ({ x, y, width, height }, spot) => spot.x > x && spot.x < x + width && spot.y > y && spot.y < y + height;
/** Where the lines cross an upright, from the top down. */
const crossings = (raked, x) => raked.lines.flatMap(line => line.slice(1).flatMap((to, index) => {
  const from = line[index];
  return from.x <= x !== to.x <= x ? [from.y + ((to.y - from.y) * (x - from.x)) / (to.x - from.x)] : [];
})).sort((a, b) => a - b);
/** How far each line has moved from where it would run with nothing on the table, at an upright, where none turns back. */
const moved = (raked, x) => crossings(raked, x).map((y, index) => y - (Math.ceil(raked.box.y / raked.gap) + index) * raked.gap);

/** A number from 0 to 1, always the same ones in the same order. */
function dice(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

test('no line runs through a word, however many there are and whatever their marks', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const roll = dice(seed);
    const count = 2 + Math.floor(roll() * 26);
    const stones = [];
    while (stones.length < count) {
      const stone = word(roll() * 900, roll() * 620, ['', '', '^', '.', '~', '?', '!', '@', '&', '*', '=', '%', '#', '$', '^^', '?!', '~#'][Math.floor(roll() * 17)], 30 + roll() * 130, 11 + roll() * 40);
      const near = stones.some(({ box: b }) => b.x < stone.box.x + stone.box.width + 3 && b.x + b.width > stone.box.x - 3 && b.y < stone.box.y + stone.box.height + 3 && b.y + b.height > stone.box.y - 3);
      if (!near) stones.push(stone);
    }
    const pairs = [box(100, 80, 400, 300), box(160, 120, 200, 140)];
    const spots = places(rake(stones, pairs));
    const struck = stones.filter(stone => spots.some(spot => isIn(stone.box, spot)));
    assert.deepEqual(struck, [], `seed ${seed}: ${count} words`);
  }
});

test('with nothing to bend them the lines are straight, and they are straight again past a word’s reach', () => {
  const raked = rake([word(0, 0)], []);
  for (const x of [raked.box.x + 1, raked.box.x + raked.box.width - 1]) for (const off of moved(raked, x)) assert.ok(Math.abs(off) < 0.01);
  assert.ok(raked.lines.length > 10);
  assert.deepEqual(rake([], []).lines, []);
});

test('each mark bends them its own way', () => {
  // Lines go up over a lifted word and down over a settled one, and farther down over the ground's.
  const drift = mark => {
    const raked = rake([word(0, 0, mark)], []);
    const [near, far] = [0, raked.box.x + 1].map(x => crossings(raked, x).filter(y => Math.abs(y) > 30 && Math.abs(y) < 90));
    return near.reduce((sum, y) => sum + y, 0) / near.length - far.reduce((sum, y) => sum + y, 0) / far.length;
  };
  assert.ok(drift('^') < drift('') && drift('') < drift('.') && drift('.') < drift('$'));
  // A heavy word draws them in, and one that makes room sends them off.
  const crowd = mark => crossings(rake([word(0, 0, mark)], []), 0).filter(y => Math.abs(y) < 60).length;
  assert.ok(crowd('*') > crowd('') && crowd('') > crowd('!'));
  // A vibration rings: some of its lines go all the way around.
  const closed = mark => rake([word(0, 0, mark)], []).lines.filter(line => Math.hypot(line[0].x - line.at(-1).x, line[0].y - line.at(-1).y) < 0.01).length;
  assert.ok(closed('#') >= 3);
  assert.equal(closed(''), 0);
  // A question winds them up: they are longer. A loose word sets them waving: they turn back and forth.
  const length = mark => rake([word(0, 0, mark)], []).lines.reduce((sum, line) => sum + line.slice(1).reduce((all, to, index) => all + Math.hypot(to.x - line[index].x, to.y - line[index].y), 0), 0);
  assert.ok(length('?') > length('~') && length('~') > length(''));
});

test('what holds still straightens what bends beside it', () => {
  const bend = marks => Math.max(...moved(rake([word(0, 0, '^'), word(150, 0, marks)], []), 75).map(Math.abs));
  assert.ok(bend('=') < bend(''));
  assert.ok(bend('%') < bend(''));
});

test('a pair of braces lets through only a share', () => {
  const stones = [word(0, 0, '^')];
  const bend = pairs => moved(rake(stones, pairs), 110).reduce((sum, off) => sum + Math.abs(off), 0);
  assert.ok(bend([box(-70, -60, 140, 120)]) < bend([]));
});

test('two that gather lean toward each other', () => {
  // How far the lines around the first come down on their way across it, toward the second.
  const down = marks => {
    const raked = rake([word(0, 0, marks), word(170, 110, marks)], []);
    const [before, after] = [-60, 60].map(x => moved(raked, x).reduce((sum, off) => sum + off, 0));
    return after - before;
  };
  assert.ok(down('&') > down('') + 50);
});

test('a word that moves a little changes only the lines near it', () => {
  const at = y => rake([word(0, 0), word(0, 700), word(400, y)], []);
  const [before, after] = [at(100), at(104)];
  assert.deepEqual(after.box, before.box);
  const kept = new Set(before.lines.map(line => JSON.stringify(line)));
  const same = after.lines.filter(line => kept.has(JSON.stringify(line))).length;
  assert.ok(same > after.lines.length / 2, `${same} of ${after.lines.length}`);
});

test('a large table is raked coarser, and no slower than it has to be', () => {
  const stones = Array.from({ length: 900 }, (_, index) => word((index % 30) * 130, Math.floor(index / 30) * 70, '?'.repeat(index % 3 === 0 ? 1 : 0)));
  const small = rake(stones.slice(0, 5), []);
  const large = rake(stones, []);
  assert.ok(large.gap > small.gap);
  const spots = places(large);
  assert.equal(stones.filter(stone => spots.some(spot => isIn(stone.box, spot))).length, 0);
});
