import test from 'node:test';
import assert from 'node:assert/strict';
import { linkPull, linkRestLength } from '../src/js/simulation/edges/relations.ts';

test('a bond pulls when stretched and pushes when compressed', () => {
  const link = { kind: 'bond', source: {}, target: {} };
  assert.equal(linkPull(link, 200, 1), 5);
  assert.equal(linkPull(link, 180, 1), 0);
  assert.equal(linkPull(link, 160, 1), -5);
  assert.equal(linkPull(link, 200, 0), 0);
});

test('the same gap as the simulation protects enlarged nodes', () => {
  const link = { kind: 'holds', source: { r: 100 }, target: { r: 75 } };
  assert.equal(linkRestLength(link), 199);
  assert.ok(linkPull(link, 190, 1) < 0);
});

test('display-only ties are quiet and hand-drawn ties respect layers', () => {
  const ends = { source: { colorindex: 1 }, target: { colorindex: 14 } };
  for (const kind of ['names', 'pairs', 'defines', 'applies', 'refers']) {
    assert.equal(linkPull({ kind, ...ends }, 250, 1), 0);
  }
  const drawn = { kind: 'drawn', ...ends };
  assert.ok(linkPull(drawn, 250, 1) > 0);
  drawn.target.colorindex = 2;
  assert.ok(linkPull(drawn, 250, 1) < 0);
});

import { samplePull } from '../src/js/simulation/edges/contours.ts';

test('a signed field follows a tie and opposite contributions cancel', () => {
  const tie = { x: 0, y: 0, dx: 200, dy: 0, pull: 2 };
  const { grid, w, h } = samplePull([tie]);
  assert.equal(grid.length, w * h);
  assert.equal(grid[0], 0);
  assert.ok(Math.max(...grid) > 1);
  const opposite = { ...tie, pull: -2 };
  assert.ok(samplePull([opposite]).grid.every(v => v <= 0));
  assert.ok(samplePull([tie, opposite]).grid.every(v => v === 0));
  assert.equal(samplePull([]), null);
});

test('the contour grid stays bounded for a widely spaced scene', () => {
  const { w, h } = samplePull([{ x: -10000, y: 4000, dx: 40000, dy: -20000, pull: 10 }]);
  assert.ok(w * h < 12000);
});
