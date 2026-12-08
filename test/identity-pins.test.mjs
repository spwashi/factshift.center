import test from 'node:test';
import assert from 'node:assert/strict';
import { readLine } from '../src/js/vendor/spw-reader/reader.min.js';
import {
  applyPins,
  carryAcrossEdit,
  clearPins,
  identityOf,
  pinWord,
  resonateNodes,
} from '../src/js/modes/spw/identity-pins.ts';

function nodesFromReading(line) {
  const out = [];
  const walk = (sub, path, offset) => {
    const r = readLine(sub);
    if (r.word.text) {
      out.push({
        id: `${path}:word`,
        name: r.word.text,
        kind: 'anatomy + word',
        span: { start: offset + r.word.start, end: offset + r.word.end },
      });
    }
    for (let i = 0; i < r.parts.length; i++) {
      const part = r.parts[i];
      if (part.reading && /[{[(<]/.test(part.text)) {
        walk(part.text, `${path}:part${i}`, offset + part.start);
      } else {
        out.push({
          id: `${path}:part${i}`,
          name: part.text,
          kind: 'anatomy + part',
          span: { start: offset + part.start, end: offset + part.end },
        });
      }
    }
  };
  walk(line, 'anatomy', 0);
  return out;
}

test('identityOf and resonateNodes couple shared referents across marks and walls without linking particles or marks', () => {
  assert.equal(identityOf('~atp'), 'atp');
  assert.equal(identityOf('<omega>'), 'omega');
  assert.equal(identityOf('(~lambda)'), 'lambda');
  assert.equal(identityOf('foo~'), 'foo');

  const nodes = [
    { id: 'a:part1', name: '~atp', kind: 'anatomy + part' },
    { id: 'b:part0', name: 'atp', kind: 'anatomy + part' },
    { id: 'a:concept', name: '<omega>', kind: 'anatomy + concept' },
    { id: 'b:word', name: 'omega', kind: 'anatomy + word' },
    { id: 'open', name: '{', kind: 'anatomy + open', particle: { pair: 'close', q: 2, depth: 0 } },
    { id: 'side', name: '~', kind: 'anatomy + before' },
    { id: 'dot', name: '·', kind: 'anatomy + word' },
  ];
  const links = resonateNodes(nodes);
  assert.equal(links.length, 2);
  const triple = [
    { id: '1', name: 'contact', kind: 'anatomy + part' },
    { id: '2', name: '~contact', kind: 'anatomy + part' },
    { id: '3', name: '<contact>', kind: 'anatomy + concept' },
  ];
  const cycle = resonateNodes(triple);
  assert.deepEqual(cycle.map(link => [link.source, link.target]), [
    ['1', '2'],
    ['2', '3'],
    ['3', '1'],
  ]);
  assert.deepEqual(
    links.map(l => [l.source, l.target]),
    [
      ['a:part1', 'b:part0'],
      ['a:concept', 'b:word'],
    ],
  );
  assert.notEqual(nodes[4].colorindex, 9);
  assert.notEqual(nodes[5].colorindex, 9);
  assert.notEqual(nodes[6].colorindex, 9);
});

test('inserting ink before ring carries surviving positions and velocities across shelf{chip{ring, pill}, card{lifted}}', () => {
  const beforeLine = 'shelf{chip{ring, pill}, card{lifted}}';
  const afterLine = 'shelf{chip{ink, ring, pill}, card{lifted}}';
  const prev = nodesFromReading(beforeLine);
  prev.forEach((node, idx) => {
    node.x = 100 + idx * 40;
    node.y = 200 + idx * 20;
    node.vx = idx + 0.5;
    node.vy = -idx - 0.25;
  });

  const next = nodesFromReading(afterLine);
  next.forEach(node => {
    node.x = 0;
    node.y = 0;
  });
  carryAcrossEdit(prev, next, beforeLine, afterLine);

  const byName = name => next.find(n => n.name === name);
  const prevByName = name => prev.find(n => n.name === name);

  for (const survivor of ['shelf', 'chip', 'ring', 'pill', 'card', 'lifted']) {
    assert.equal(byName(survivor).x, prevByName(survivor).x, `${survivor} x preserved`);
    assert.equal(byName(survivor).y, prevByName(survivor).y, `${survivor} y preserved`);
    assert.equal(byName(survivor).vx, prevByName(survivor).vx, `${survivor} vx preserved`);
    assert.equal(byName(survivor).vy, prevByName(survivor).vy, `${survivor} vy preserved`);
  }
  assert.equal(byName('ink').x, 0);
});

test('two identically named parts keep a hand pin on the pinned occurrence when an earlier sibling is inserted', () => {
  clearPins();
  const beforeLine = 'chip{ring, ring}';
  const afterLine = 'chip{ink, ring, ring}';
  const prev = nodesFromReading(beforeLine);
  const ringsBefore = prev.filter(n => n.name === 'ring');
  assert.equal(ringsBefore.length, 2);

  // Pin only the second ring occurrence.
  Object.assign(ringsBefore[0], { x: 80, y: 120, vx: 1, vy: 2 });
  Object.assign(ringsBefore[1], { x: 320, y: 180, fx: 320, fy: 180, placed: true, vx: 0, vy: 0 });
  pinWord('ring', 320, 180, 800, 600);

  const next = nodesFromReading(afterLine);
  carryAcrossEdit(prev, next, beforeLine, afterLine);
  applyPins(next, 800, 600, 'anatomy', afterLine);

  const ringsAfter = next.filter(n => n.name === 'ring');
  assert.equal(ringsAfter.length, 2);
  assert.equal(ringsAfter[0].placed, undefined);
  assert.equal(ringsAfter[0].fx, undefined);
  assert.equal(ringsAfter[0].x, 80);
  assert.equal(ringsAfter[1].placed, true);
  assert.equal(ringsAfter[1].fx, 320);
  assert.equal(ringsAfter[1].fy, 180);
  clearPins();
});

test('cross-slot referent glide carries state when (T)rate{k} turns into rate[T]{k}', () => {
  const prev = [
    { id: 'anatomy:word', name: 'rate', kind: 'anatomy + word', x: 200, y: 100, span: { start: 3, end: 7 } },
    { id: 'anatomy:scene', name: '(T)', kind: 'anatomy + scene', x: 140, y: 160, vx: 1.5, vy: -0.5, span: { start: 0, end: 3 } },
  ];
  const next = [
    { id: 'anatomy:word', name: 'rate', kind: 'anatomy + word', x: 0, y: 0, span: { start: 0, end: 4 } },
    { id: 'anatomy:mode', name: 'T', kind: 'anatomy + mode', x: 0, y: 0, span: { start: 4, end: 7 } },
  ];
  carryAcrossEdit(prev, next, '(T)rate{k}', 'rate[T]{k}');
  assert.equal(next[1].x, 140);
  assert.equal(next[1].y, 160);
  assert.equal(next[1].vx, 1.5);
  assert.equal(next[1].vy, -0.5);
});
