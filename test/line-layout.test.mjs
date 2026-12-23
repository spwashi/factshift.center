import { stage } from './canvas.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { draftAnatomy, expressionHeight, lineAnatomy } = await import('../src/js/modes/spw/line-anatomy.ts');
const { paperFor } = await import('../src/js/simulation/nodes/attr/paper.ts');
const { lookOf, marksBefore, roomBefore } = await import('../src/ts/simulation/view/slip.ts');
const { reachOf } = await import('../src/ts/simulation/reach.ts');

/** The line as a file's map lays it: in a cell of its own, this wide. */
const inCell = (line, w = 480) => lineAnatomy(line, { x: 0, y: 0, w, h: expressionHeight(line, w, 0, 'world:L0') }, 'world:L0', 0);
const named = (anatomy, name) => anatomy.nodes.filter(node => node.name === name);
const boxOf = node => {
  const { w, h } = paperFor(node);
  return { name: node.name, left: node.x - w / 2, right: node.x + w / 2, top: node.y - h / 2, bottom: node.y + h / 2 };
};
/** The first two words that lie on each other, or nothing. */
function covered(anatomy) {
  const boxes = anatomy.nodes.filter(node => lookOf(node) === 'slip').map(boxOf);
  for (const [at, a] of boxes.entries()) for (const b of boxes.slice(at + 1)) {
    if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) return `${a.name} on ${b.name}`;
  }
  return null;
}

test('a list with nothing in it is its pair, and the room between', () => {
  for (const line of ['[ ]', '#[ ]', '#[ ][reg=list]', 'seeds{note; pieces = #[ ][reg=list]}', '#[ ][reg=list] & soil', 'soil ~> [ ]', '[[ ], soil]']) {
    for (const anatomy of [draftAnatomy(line), inCell(line)]) {
      const ids = new Set(anatomy.nodes.map(node => String(node.id)));
      for (const { source, target, kind } of anatomy.links) assert.ok(ids.has(String(source)) && ids.has(String(target)), `${line}: a ${kind} tie has both its ends`);
      const list = anatomy.regions.find(region => region.id.endsWith(':items'));
      assert.ok(list && [list.x, list.y, list.width, list.height].every(Number.isFinite) && list.width > 0, line);
      assert.equal(covered(anatomy), null, line);
    }
  }
});

test('the marks before a list hang off its bracket, in room of their own', () => {
  const { regions, nodes } = draftAnatomy('soil{note; $%[ring, pill, neither]}');
  const list = regions.find(region => region.id.endsWith(':items'));
  const body = regions.find(region => region.id.endsWith(':definition'));
  assert.equal(marksBefore(list.title), '$%');
  assert.ok(list.x - roomBefore(list.title) >= body.x, 'inside the braces it is written in');
  assert.equal(nodes.filter(node => /[$%]/.test(node.name)).length, 0, 'not on a word: they are the list\'s');
  assert.equal(marksBefore(draftAnatomy('[ring, pill]').regions[0].title), '');
});

test('no word lies on another, on the stage or in a map\'s cell', () => {
  const lines = [
    'garden[care]{soil, ~rain, [teal, ~jade]}(spring)<harvest>',
    'tide{ mudskipper_burrow; brackish_channel; the_mangroves_long_roots; crab }',
    'arrival{ a_low_table; @someone_you_know; !put_the_kettle_on_before_they_sit }',
    'the_first_long_name{one} & the_second_long_name{two} ~> the_third_long_name{three}',
    'field{ left_behind_words @ a_place_with_a_long_name; ?next }',
    'rain{soil, seed} ~ rain{soil, stone}',
  ];
  for (const width of [1280, 390]) {
    Object.assign(stage, { width, height: 860 });
    for (const line of lines) assert.equal(covered(draftAnatomy(line)), null, `${width} across: ${line}`);
  }
  Object.assign(stage, { width: 1280, height: 860 });
  for (const line of lines) assert.equal(covered(inCell(line)), null, `in a cell: ${line}`);
});

test('a word said twice is still the part it was', () => {
  const { nodes } = draftAnatomy('rain{soil, rain, seed}');
  const [subject, part] = named(nodes.length ? { nodes } : {}, 'rain');
  assert.equal(subject.kind, 'anatomy + word');
  assert.equal(part.kind, 'anatomy + part');
  assert.deepEqual(reachOf(part, nodes).map(({ selector, ids }) => `${selector || 'all'} ${ids.length}`), ['"rain" 2', 'part 3', 'all 4']);
});
