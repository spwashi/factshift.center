import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CLOTH, CLOTHS, CLOTH_OF, scrapColor, toned } from '../src/ts/simulation/view/cloth.ts';
import { nest, noteBy, quiltFor, shareOf } from '../src/ts/simulation/view/patchwork.ts';
import { TABLES, isPale } from '../src/ts/simulation/view/tables.ts';
import { parse } from '../src/js/vendor/spw-reader/reader.min.js';

const word = (id, x, y, width = 90, height = 34) => ({ id, box: { x: x - width / 2, y: y - height / 2, width, height } });
const well = (id, holder, x, y, width, height) => ({ id, holder, box: { x, y, width, height } });
const area = corners => Math.abs(corners.reduce((sum, a, i) => { const b = corners[(i + 1) % corners.length]; return sum + a.x * b.y - b.x * a.y; }, 0)) / 2;
const near = (a, b, by, said) => assert.ok(Math.abs(a - b) <= by, `${said}: ${a} and ${b}`);
/** Does a straight side go through the inside of a box? */
const crosses = (a, b, box) => {
  let [from, to] = [0, 1];
  for (const [at, by, low, high] of [[a.x, b.x - a.x, box.x, box.x + box.width], [a.y, b.y - a.y, box.y, box.y + box.height]]) {
    if (Math.abs(by) < 1e-9) { if (at <= low + 0.01 || at >= high - 0.01) return false; continue; }
    const [one, two] = [(low + 0.01 - at) / by, (high - 0.01 - at) / by].sort((p, q) => p - q);
    from = Math.max(from, one); to = Math.min(to, two);
  }
  return from < to;
};
const within = (corners, x, y) => corners.every((a, i) => { const b = corners[(i + 1) % corners.length]; return (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x) >= -0.01; });

/** garden[care](spring){soil, water, ~seed{root, shoot}}<harvest> ~> table, where the canvas lays it. */
const WORDS = [word('table', 880, 111), word('garden', 676, 111, 140), word('spring', 676, 176, 82), word('soil', 676, 264, 120), word('water', 676, 308, 70, 32), word('seed', 666, 352, 84), word('root', 634, 430, 60, 32), word('shoot', 713, 430, 70, 32), word('harvest', 676, 528, 82, 30)];
const WELLS = [well('body', 'body', 535, 206, 280, 278), well('seed-body', 'body', 565, 373, 222, 95), well('scene', 'scene', 612, 151, 128, 50), well('concept', 'concept', 611, 506, 130, 45)];
const LINE = () => quiltFor(nest(WORDS, WELLS));

/** Every word on one patch with room to spare, no seam through a word, no dents, no cloth missing or doubled. */
function sound(quilt, words) {
  for (const { id, corners } of quilt.patches) {
    assert.ok(corners.length >= 3, id);
    const turns = corners.map((a, i) => { const b = corners[(i + 1) % corners.length]; const c = corners[(i + 2) % corners.length]; return (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x); });
    assert.ok(turns.every(turn => turn > -0.01), `${id} has no dent`);
  }
  near(quilt.patches.reduce((sum, patch) => sum + area(patch.corners), 0), area(quilt.edge), 0.5, 'the patches make up the quilt');
  for (const { id, box } of words) {
    const own = quilt.patches.filter(patch => patch.id === id && !patch.scrap);
    assert.equal(own.length, 1, `${id} has one patch`);
    for (const [x, y] of [[box.x, box.y], [box.x + box.width, box.y], [box.x, box.y + box.height], [box.x + box.width, box.y + box.height]]) assert.ok(within(own[0].corners, x, y), `${id} lies on its patch`);
    for (const patch of quilt.patches) patch.corners.forEach((a, i) => assert.ok(!crosses(a, patch.corners[(i + 1) % patch.corners.length], box), `a seam of ${patch.id} runs through ${id}`));
  }
}

test('a line becomes a quilt: a patch to a word, straight seams between them, nothing left bare', () => sound(LINE(), WORDS));

test('a patch says what holds its word, and how deep it lies', () => {
  const at = new Map(LINE().patches.filter(patch => !patch.scrap).map(({ id, held, depth }) => [id, `${held} ${depth}`]));
  assert.deepEqual([...at].sort(), [['garden', 'line 0'], ['harvest', 'concept 1'], ['root', 'body 2'], ['seed', 'body 1'], ['shoot', 'body 2'], ['soil', 'body 1'], ['spring', 'scene 1'], ['table', 'line 0'], ['water', 'body 1']]);
});

test('a container keeps its words together: no scrap of the line is cut inside it', () => {
  const quilt = LINE();
  const block = quilt.patches.filter(patch => patch.held === 'body');
  const [left, right] = [Math.min(...block.flatMap(patch => patch.corners.map(spot => spot.x))), Math.max(...block.flatMap(patch => patch.corners.map(spot => spot.x)))];
  assert.ok(left <= 535 && right >= 815, 'the block covers its braces');
  for (const patch of quilt.patches.filter(each => each.held === 'line')) for (const { x, y } of patch.corners) assert.ok(!(x > 536 && x < 814 && y > 207 && y < 483), `${patch.id} reaches into the body`);
});

test('the same line is cut the same way, and a small move is a small change', () => {
  assert.deepEqual(LINE(), LINE());
  const moved = quiltFor(nest(WORDS.map(each => (each.id === 'table' ? word('table', 884, 113) : each)), WELLS));
  sound(moved, WORDS.filter(each => each.id !== 'table'));
  const [before, after] = [LINE(), moved].map(quilt => quilt.patches.find(patch => patch.id === 'water').corners);
  assert.equal(before.length, after.length);
  for (const spot of before) near(Math.min(...after.map(each => Math.hypot(spot.x - each.x, spot.y - each.y))), 0, 3, 'a patch beside the move hardly changes');
});

test('any scatter of words that do not touch can be sewn, or is parted where they do', () => {
  for (let seed = 0; seed < 60; seed++) {
    const words = [];
    for (let i = 0; words.length < 3 + (seed % 14) && i < 400; i++) {
      const [x, y, w] = ['x', 'y', 'w'].map(each => shareOf(`${seed}${each}${i}`));
      const next = word(`w${words.length}`, x * 1100, y * 620, 50 + w * 130);
      // A straight seam can always be found when every pair is parted along a row or a column of their own.
      if (words.every(({ box }) => next.box.y > box.y + box.height + 14 || next.box.y + next.box.height + 14 < box.y)) words.push(next);
    }
    sound(quiltFor(words), words);
  }
  const touching = quiltFor([word('a', 100, 100), word('b', 140, 104)]);
  assert.equal(touching.patches.filter(patch => !patch.scrap).length, 2);
  assert.equal(quiltFor([]), null);
});

test('an empty container is one patch of its own cloth', () => {
  const [only] = quiltFor(nest([], [well('empty', 'body', 0, 0, 90, 60)])).patches.filter(patch => !patch.scrap);
  assert.deepEqual([only.id, only.held, only.depth], ['empty', 'body', 1]);
});

test('every cloth has its two pictures and a note on where it comes from, and every container has a cloth', () => {
  const at = path => new URL(`../src/images/${path}`, import.meta.url);
  const note = readFileSync(at('cloth.spw'), 'utf8');
  assert.equal(parse(note).issues?.length ?? 0, 0, 'the note reads');
  assert.deepEqual(Object.values(CLOTH_OF), CLOTHS.slice(0, 5), 'one cloth each');
  const strip = readFileSync(at('cloths.webp'));
  assert.equal(strip.toString('latin1', 12, 16), 'VP8 ', 'a plain webp keeps its size where this reads it');
  assert.deepEqual([strip.readUInt16LE(26), strip.readUInt16LE(28)], [CLOTHS.length * 96, 192], 'a square of each, by night over by day');
  for (const cloth of CLOTHS) for (const dye of ['night', 'day']) {
    const file = `cloth/${cloth}-${dye}.webp`;
    assert.ok(note.includes(`.${cloth}{`) && note.includes(`"${file}"`) && existsSync(at(file)), file);
    assert.match(CLOTH[cloth][dye], /^#[0-9a-f]{6}$/);
  }
});

test('cloth is dyed pale for the tables the stylesheets call pale, and for no others', () => {
  const src = new URL('../src/stylesheets/', import.meta.url);
  const pale = `:is(${TABLES.filter(isPale).map(table => `[data-table="${table}"]`).join(', ')})`;
  for (const file of globSync('**/*.scss', { cwd: fileURLToPath(src) })) {
    for (const [group] of readFileSync(new URL(file, src), 'utf8').matchAll(/:is\(\[data-table[^)]*\)/g)) assert.equal(group, pale, file);
  }
});

test('a scrap is the color of its cloth, lighter or darker, and never far from it by day', () => {
  assert.equal(toned('#808080', 0), '#808080');
  assert.equal(toned('#808080', 1), '#ffffff');
  assert.equal(toned('#808080', -1), '#000000');
  assert.equal(scrapColor('a', 'silk', 'day'), scrapColor('a', 'silk', 'day'));
  assert.ok(new Set(Array.from({ length: 40 }, (_, i) => scrapColor(`s${i}`, 'tile', 'night'))).size === 4);
});

test('a note finds room by its word: under it, over it, or beside it, and clear of every line', () => {
  const box = { x: 100, y: 100, width: 80, height: 30 };
  const patch = (left, top, right, bottom) => [{ x: left, y: top }, { x: right, y: top }, { x: right, y: bottom }, { x: left, y: bottom }];
  const size = { width: 40, height: 10 };
  const roomy = patch(0, 0, 300, 300);
  assert.deepEqual(noteBy(roomy, box, size, []), { x: 120, y: 134, ...size }, 'under its middle');
  const stem = [{ x: 140, y: 115 }, { x: 140, y: 260 }];
  const aside = noteBy(roomy, box, size, [stem]);
  assert.equal(aside.y, 134);
  assert.ok(aside.x + size.width <= 136 || aside.x >= 144, 'a stem goes down from the word, so the note stands next to it');
  assert.equal(noteBy(patch(0, 0, 300, 140), box, size, []).y, 86, 'no room under, so over');
  const level = noteBy(patch(0, 92, 300, 138), box, size, []);
  assert.equal(level.y, 110);
  assert.ok(level.x >= 184 || level.x + size.width <= 96, 'a tight row has room only beside');
  assert.equal(noteBy(patch(92, 92, 188, 138), box, size, []), null, 'and a close-cut patch has none');
  const crowded = [{ x: 60, y: 137 }, { x: 260, y: 137 }];
  assert.equal(noteBy(patch(0, 0, 900, 300), box, size, [crowded]).y, 86, 'over its word sooner than under it and far away');
});

test('a note is never outside its patch or through a line, wherever they are', () => {
  let seed = 5;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let placed = 0;
  for (let round = 0; round < 80; round++) {
    const words = Array.from({ length: 6 }, (_, i) => ({ id: `w${i}`, name: `w${round}`, box: { x: (i % 3) * 170 + random() * 40, y: Math.floor(i / 3) * 110 + random() * 30, width: 50 + random() * 50, height: 28 } }));
    const lines = words.slice(1).map(({ box }, i) => [{ x: words[i].box.x + 20, y: words[i].box.y + 14 }, { x: box.x + 20, y: box.y + 14 }]);
    const { patches } = quiltFor(words);
    for (const { box, id } of words) {
      const { corners } = patches.find(patch => patch.id === id && !patch.scrap);
      const note = noteBy(corners, box, { width: 48, height: 10 }, lines);
      if (!note) continue;
      placed++;
      const spots = [[note.x, note.y], [note.x + 48, note.y], [note.x + 48, note.y + 10], [note.x, note.y + 10]].map(([x, y]) => ({ x, y }));
      const whole = area(corners);
      for (const spot of spots) near(corners.reduce((sum, a, i) => sum + area([a, corners[(i + 1) % corners.length], spot]), 0), whole, 0.5, 'inside its patch');
      for (const [a, b] of lines) assert.ok(!crosses(a, b, note), 'no line through it');
      assert.ok(note.x + note.width <= box.x || note.x >= box.x + box.width || note.y + note.height <= box.y || note.y >= box.y + box.height, 'and not on its word');
    }
  }
  assert.ok(placed > 300, `${placed} of 480 had room`);
});
