import assert from 'node:assert/strict';
import test from 'node:test';
import { clusterForce, clusterKeyOf, groupClusters } from '../src/ts/simulation/cluster-physics.ts';

test('clusterKeyOf prefers explicit colorindex and falls back to leading Spw sigil', () => {
  assert.equal(clusterKeyOf({ colorindex: 'spwashi-datum-3', name: '?wonder' }), 'color:spwashi-datum-3');
  assert.equal(clusterKeyOf({ name: '?wonder' }), 'op:?');
  assert.equal(clusterKeyOf({ name: '!act' }), 'op:!');
  assert.equal(clusterKeyOf({ name: 'plain' }), null);
});

test('same-color loose nodes gather smoothly when beyond ideal radius', () => {
  const a = { id: 'a', name: 'a', colorindex: 'spwashi-datum-2', x: 0, y: 0, vx: 0, vy: 0 };
  const b = { id: 'b', name: 'b', colorindex: 'spwashi-datum-2', x: 300, y: 0, vx: 0, vy: 0 };
  clusterForce([a, b], 0.5);
  assert.ok(a.vx > 0, 'left member should accelerate toward centroid');
  assert.ok(b.vx < 0, 'right member should accelerate toward centroid');
});

test('distinct color clusters separate to preserve architectural gutters', () => {
  const redA = { id: 'r1', name: 'r1', colorindex: 'spwashi-datum-2', x: 100, y: 100, vx: 0, vy: 0 };
  const redB = { id: 'r2', name: 'r2', colorindex: 'spwashi-datum-2', x: 110, y: 100, vx: 0, vy: 0 };
  const tealA = { id: 't1', name: 't1', colorindex: 'spwashi-datum-3', x: 140, y: 100, vx: 0, vy: 0 };
  const tealB = { id: 't2', name: 't2', colorindex: 'spwashi-datum-3', x: 150, y: 100, vx: 0, vy: 0 };

  clusterForce([redA, redB, tealA, tealB], 0.6);
  const redMeanVx = (redA.vx + redB.vx) / 2;
  const tealMeanVx = (tealA.vx + tealB.vx) / 2;
  assert.ok(redMeanVx < 0, 'left cluster centroid should shift left');
  assert.ok(tealMeanVx > 0, 'right cluster centroid should shift right');
});

test('anchored Spw anatomy nodes and pinned nodes are untouched by clusterForce', () => {
  const pinned = { id: 'p', name: '?pin', fx: 10, fy: 10, x: 10, y: 10, vx: 0, vy: 0 };
  const anchored = { id: 'an', name: '?slot', anchor: { x: 200, y: 0, strength: 0.4 }, x: 200, y: 0, vx: 0, vy: 0 };
  const loose = { id: 'l', name: '?loose', x: 400, y: 0, vx: 0, vy: 0 };

  assert.equal(groupClusters([pinned, anchored, loose]).length, 0);
  clusterForce([pinned, anchored, loose], 0.8);
  assert.equal(pinned.vx, 0);
  assert.equal(anchored.vx, 0);
  assert.equal(loose.vx, 0);
});

test('scene cohesion option scales clustering strength cleanly', () => {
  const lowA = { id: 'a', name: '~one', x: 0, y: 0, vx: 0, vy: 0 };
  const lowB = { id: 'b', name: '~two', x: 260, y: 0, vx: 0, vy: 0 };
  const highA = { id: 'a', name: '~one', x: 0, y: 0, vx: 0, vy: 0 };
  const highB = { id: 'b', name: '~two', x: 260, y: 0, vx: 0, vy: 0 };

  clusterForce([lowA, lowB], 0.5, { cohesion: 0.6 });
  clusterForce([highA, highB], 0.5, { cohesion: 1.4 });
  assert.ok(highA.vx > lowA.vx);
});
