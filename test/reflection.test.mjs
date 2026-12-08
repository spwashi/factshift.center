import test from 'node:test';
import assert from 'node:assert/strict';
import { axisSpan, reflectNodes, reflectPoints, scaleNodes, scalePoints } from '../src/ts/simulation/reflection.ts';

test('vertical and horizontal reflection preserve order, distances, and return on a second flip', () => {
  const points = [{ x: 10, y: 20 }, { x: 30, y: 80 }, { x: 70, y: 50 }];
  assert.equal(axisSpan(points, 'y'), 60);
  assert.equal(axisSpan(points, 'x'), 60);
  assert.equal(axisSpan([{ x: 1, y: 10 }, { x: 5, y: 90 }], 'y'), 80);
  const upDown = reflectPoints(points, 'y');
  assert.deepEqual(upDown, [{ x: 10, y: 80 }, { x: 30, y: 20 }, { x: 70, y: 50 }]);
  const leftRight = reflectPoints(points, 'x');
  assert.deepEqual(leftRight, [{ x: 70, y: 20 }, { x: 50, y: 80 }, { x: 10, y: 50 }]);
  for (const axis of ['x', 'y']) {
    const reflected = reflectPoints(points, axis);
    assert.deepEqual(reflectPoints(reflected, axis), points);
    assert.equal(Math.hypot(reflected[0].x - reflected[1].x, reflected[0].y - reflected[1].y),
      Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y));
  }
  assert.deepEqual(reflectPoints([], 'y'), []);
});

test('a flip reflects velocity and pinned axes without pinning loose nodes', () => {
  const nodes = [
    { x: 10, y: 20, fx: 10, fy: 20, vx: 3, vy: -4 },
    { x: 30, y: 80, fx: null, fy: null, vx: -2, vy: 6 },
  ];
  assert.equal(reflectNodes(nodes, 'y'), 'moved');
  assert.deepEqual(nodes, [
    { x: 10, y: 80, fx: 10, fy: 80, vx: 3, vy: 4 },
    { x: 30, y: 20, fx: null, fy: null, vx: -2, vy: -6 },
  ]);
  assert.equal(reflectNodes(nodes, 'y'), 'moved');
  assert.deepEqual(nodes.map(({ x, y }) => ({ x, y })), [{ x: 10, y: 20 }, { x: 30, y: 80 }]);
  const unplaced = [{ x: 0, y: 1 }, { x: 3 }];
  assert.equal(reflectNodes(unplaced, 'y'), 'unplaced');
  assert.deepEqual(unplaced, [{ x: 0, y: 1 }, { x: 3 }]);
  assert.equal(reflectNodes([{ x: 1, y: 4 }, { x: 3, y: 4 }], 'y'), 'aligned');
});

test('the two reflections commute and keep a partially pinned axis pinned', () => {
  const original = [
    { x: 10, y: 20, fx: 10, fy: null, vx: 3, vy: 4 },
    { x: 50, y: 80, fx: null, fy: 80, vx: -1, vy: -2 },
  ];
  const verticalFirst = structuredClone(original);
  const horizontalFirst = structuredClone(original);
  reflectNodes(verticalFirst, 'y');
  reflectNodes(verticalFirst, 'x');
  reflectNodes(horizontalFirst, 'x');
  reflectNodes(horizontalFirst, 'y');
  assert.deepEqual(verticalFirst, horizontalFirst);
  assert.deepEqual(verticalFirst, [
    { x: 50, y: 80, fx: 50, fy: null, vx: -3, vy: -4 },
    { x: 10, y: 20, fx: null, fy: 20, vx: 1, vy: 2 },
  ]);
});

test('scaling out and back returns the same places, and pins follow', () => {
  const points = [{ x: 0, y: 0 }, { x: 40, y: 0 }];
  const grown = scalePoints(points, 1.25);
  assert.deepEqual(scalePoints(grown, 0.8), points);
  const nodes = [
    { x: 0, y: 0, fx: 0, fy: null },
    { x: 40, y: 0, fx: null, fy: null },
  ];
  assert.equal(scaleNodes(nodes, 1.25), 'moved');
  assert.equal(nodes[0].fx, nodes[0].x);
  assert.equal(nodes[1].fx, null);
  assert.equal(scaleNodes([{ x: 1, y: 1 }], 1.25), 'too-few');
  assert.equal(scaleNodes([{ x: 0, y: 0 }, { x: 0, y: 0 }], 1.25), 'aligned');
});
