import assert from 'node:assert/strict';
import test from 'node:test';
import { columnsFor, HANG, settingFor, typeset, UNIT } from '../src/ts/simulation/view/typeset.ts';
import { CLOSE, paperOf, sheetOf } from '../src/ts/simulation/view/slip.ts';

const word = (id, { size = 16, before = 0, after = 0, rows = 1, chars = id.length, ...rest } = {}) =>
  ({ id, size, paper: paperOf(chars, rows, size, 0, CLOSE), before, after, lead: [], holds: [], ...rest });
const body = (id, parts, rest = {}) => ({ id, pair: '{', flows: false, parts, ...rest });
const words = (...names) => names.map(name => word(name));

/** Where a slip's first letter stands. */
const letters = (page, piece) => page.at.get(piece.id).x + sheetOf(piece.paper).x + (piece.size * CLOSE) / 2;
const every = piece => [piece, ...[...piece.lead, ...piece.holds].flatMap(group => group.parts.flatMap(every)), ...(piece.next ? every(piece.next) : [])];
const sheets = (page, piece) => every(piece).filter(each => page.at.has(each.id)).map(each => {
  const { x, y } = page.at.get(each.id);
  const sheet = sheetOf(each.paper);
  return { id: each.id, left: x + sheet.x, right: x + sheet.x + sheet.w, top: y - each.paper.h / 2, bottom: y + each.paper.h / 2 };
});
const near = (a, b, said) => assert.ok(Math.abs(a - b) < 0.01, `${said}: ${a} and ${b}`);
/** No slip on another, every baseline on the grid, and everything inside the box it says it has. */
function sound(piece, measure, under = false) {
  const page = typeset(piece, measure, under);
  const all = sheets(page, piece);
  assert.equal(all.length, every(piece).filter(each => each.id).length, 'every slip has a place');
  all.forEach((a, index) => all.slice(index + 1).forEach(b => {
    const apart = a.right <= b.left + 0.01 || b.right <= a.left + 0.01 || a.bottom <= b.top + 0.01 || b.bottom <= a.top + 0.01;
    assert.ok(apart, `${a.id} is on ${b.id}`);
  }));
  for (const base of page.lines.values()) near(base % (UNIT / 2), 0, 'a baseline is on the grid');
  const within = group => group.parts.flatMap(part => [...part.lead, ...part.holds]).forEach(inner => {
    const [outer, held] = [page.boxes.get(group.id), page.boxes.get(inner.id)];
    assert.ok(held.x > outer.x && held.x + held.width < outer.x + outer.width && held.y > outer.y && held.y + held.height < outer.y + outer.height, `${inner.id} is inside ${group.id}`);
    within(inner);
  });
  for (let side = piece; side; side = side.next) [...side.lead, ...side.holds].forEach(within);
  const { box } = page;
  for (const each of all) assert.ok(each.left >= box.x - 0.01 && each.right <= box.x + box.width + 0.01 && each.top >= box.y - 0.01 && each.bottom <= box.y + box.height + 0.01, `${each.id} is inside`);
  return page;
}

test('the letters of a word and of what it holds share an edge, and marks hang past it', () => {
  const parts = [word('soil', { before: 20 }), word('rain'), word('sun', { after: 14 })];
  const garden = word('garden', { size: 34, before: 30, holds: [body('body', parts)] });
  const page = sound(garden, 600);
  near(letters(page, garden), 0, 'the word');
  near(letters(page, parts[0]), 0, 'and its first part, whatever mark it wears');
  near(page.boxes.get('body').x, -HANG - 20, 'the brace is hung in the margin, past a mark hung there');
  assert.equal(new Set(parts.map(part => page.lines.get(part.id))).size, 1, 'short parts run in on one row');
  assert.ok(page.box.x <= -30, 'the word’s mark hangs further out');
});

test('words that hold something share a stop for what they hold', () => {
  const inner = [body('a', words('coffee', 'walk')), body('b', words('soup')), body('c', words('film', 'talk', 'sleep'))];
  const rows = ['morning', 'noon', 'evening'].map((name, index) => word(name, { holds: [inner[index]] }));
  const page = sound(word('day', { size: 34, holds: [body('body', [...rows, word('rest'), word('repeat')])] }), 600);
  for (const row of rows) near(letters(page, row), 0, row.id);
  assert.equal(new Set(inner.map(group => page.boxes.get(group.id).x)).size, 1, 'one stop');
  assert.equal(new Set(inner.map(group => letters(page, group.parts[0]))).size, 1, 'and one edge for the letters there');
  inner.forEach((group, index) => assert.equal(page.lines.get(group.parts[0].id), page.lines.get(rows[index].id), 'on its word’s baseline'));
  assert.equal(page.lines.get('rest'), page.lines.get('repeat'), 'plain parts after them run in together');
});

test('a list too long for a row is set in columns, a sentence wraps and leaves no word alone', () => {
  const names = words('one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve');
  const list = sound(word('count', { size: 34, holds: [body('body', names)] }), 380);
  const lefts = new Set(names.map(name => Math.round(letters(list, name))));
  assert.ok(lefts.size < names.length / 2 && lefts.size > 1, `${lefts.size} columns`);
  const said = words('we', 'drove', 'all', 'night', 'to', 'see', 'it').map((each, index) => ({ ...each, id: `${index}` }));
  for (const measure of [240, 300, 360, 420]) {
    const page = sound(word('', { holds: [body('body', said, { flows: true })] }), measure);
    const last = page.lines.get('6');
    assert.ok([...page.lines.values()].filter(base => base === last).length > 1, `at ${measure}`);
  }
  assert.equal(columnsFor(9, 4), 3);
  assert.equal(columnsFor(12, 5), 4);
  assert.equal(columnsFor(3, 8), 3);
});

test('it holds at any depth and any width', () => {
  const deep = () => word('site', { size: 34, before: 24, lead: [body('lead', words('book'), { pair: '<' })], holds: [
    body('body', [
      word('home', { holds: [body('h', [word('tree', { holds: [body('t', words('trunk', 'branches', 'leaves', 'roots'))] }), word('a-very-long-word-to-set', { holds: [body('l', words('inside'))] })])] }),
      word('soil'), word('quote', { rows: 3, chars: 24, own: true }), word('bound', { head: 20, holds: [body('v', words('value'))] }),
      word('friend', { next: word('family', { holds: [body('f', words('dinner', 'songs'))] }) }),
    ]),
    body('scene', words('tonight'), { pair: '(' }), body('concept', words('belonging'), { pair: '<' }),
  ] });
  for (const measure of [180, 260, 340, 480, 620, 900]) for (const under of [false, true]) sound(deep(), measure, under);
});

test('joined lines stand on one baseline while there is room', () => {
  const pair = () => word('friend', { size: 34, holds: [body('a', words('dinner'))], next: word('family', { size: 34, holds: [body('b', words('songs', 'stories'))] }) });
  const wide = sound(pair(), 620);
  assert.equal(wide.lines.get('friend'), wide.lines.get('family'));
  const narrow = sound(pair(), 200);
  assert.ok(narrow.lines.get('family') > narrow.lines.get('dinner'));
});

test('on a narrow stage what a word holds stands under it, so the type stays large', () => {
  const site = () => word('site', { size: 30, holds: [body('body', [
    word('workshops', { holds: [body('w', [word('ceramics', { holds: [body('c', words('coils', 'glazes', 'firing'))] }), word('drawing')])] }), word('garden'),
  ])] });
  const setFor = (measure, stage) => {
    const { across, under } = settingFor(site, measure, stage);
    return typeset(site(), across, under);
  };
  const wide = setFor(620, { w: 1000, h: 600 });
  assert.equal(wide.lines.get('coils'), wide.lines.get('workshops'), 'beside it, with room');
  const phone = setFor(360, { w: 360, h: 560 });
  assert.ok(phone.lines.get('ceramics') > phone.lines.get('workshops'), 'under it, without');
  assert.ok(phone.box.width < 360);
});

test('a hand sets a body’s measure by its width', () => {
  const names = () => words('soil', 'rain', 'sun', 'wind', 'seed', 'root');
  const rows = measure => new Set(sound(word('garden', { size: 34, holds: [body('body', names(), { measure })] }), 620).lines.values()).size;
  assert.equal(rows(), 2);
  assert.ok(rows(220) > 2);
});
