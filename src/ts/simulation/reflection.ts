export type ReflectionAxis = 'x' | 'y'
export type Point = { x: number; y: number }
type MovingPoint = {
  x?: number; y?: number; fx?: number | null; fy?: number | null; vx?: number; vy?: number
}
export type ReflectionResult = 'moved' | 'too-few' | 'unplaced' | 'aligned'

function bounds(points: readonly Point[], axis: ReflectionAxis): [number, number] {
  let low = Infinity
  let high = -Infinity
  for (const point of points) {
    low = Math.min(low, point[axis])
    high = Math.max(high, point[axis])
  }
  return [low, high]
}

/** Distance between the outermost positions on one axis, in canvas units. */
export function axisSpan(points: readonly Point[], axis: ReflectionAxis): number {
  if (!points.length) return 0
  const [low, high] = bounds(points, axis)
  return high - low
}

/** Scale positions out from their own middle. `1.25` and its inverse `0.8` undo each other. */
export function scalePoints(points: readonly Point[], factor: number): Point[] {
  if (!points.length || !Number.isFinite(factor) || factor <= 0) return points.map(point => ({ ...point }));
  const cx = points.reduce((sum, point) => sum + point.x, 0) / points.length;
  const cy = points.reduce((sum, point) => sum + point.y, 0) / points.length;
  return points.map(point => ({ x: cx + (point.x - cx) * factor, y: cy + (point.y - cy) * factor }));
}

/** Scale positions from their own middle, leaving each node's pin or loose state intact. */
export function scaleNodes(nodes: MovingPoint[], factor: number): ReflectionResult {
  if (nodes.length < 2) return 'too-few';
  if (!Number.isFinite(factor) || factor <= 0 || factor === 1) return 'aligned';
  if (nodes.some(node => !Number.isFinite(node.x) || !Number.isFinite(node.y))) return 'unplaced';
  const places = nodes.map(node => ({ x: node.x as number, y: node.y as number }));
  if (axisSpan(places, 'x') === 0 && axisSpan(places, 'y') === 0) return 'aligned';
  const scaled = scalePoints(places, factor);
  nodes.forEach((node, index) => {
    const { x, y } = scaled[index];
    node.x = x;
    node.y = y;
    if (node.fx != null) node.fx = x;
    if (node.fy != null) node.fy = y;
  });
  return 'moved';
}

/** Reflect positions across the middle of their own bounds, without changing their order. */
export function reflectPoints(points: readonly Point[], axis: ReflectionAxis): Point[] {
  if (!points.length) return []
  const [low, high] = bounds(points, axis)
  const sum = low + high
  return points.map(point => ({ ...point, [axis]: sum - point[axis] }))
}

/** Reflect positions and motion while leaving each axis's pinned or loose state intact. */
export function reflectNodes(nodes: MovingPoint[], axis: ReflectionAxis): ReflectionResult {
  if (nodes.length < 2) return 'too-few'
  if (nodes.some(node => !Number.isFinite(node.x) || !Number.isFinite(node.y))) return 'unplaced'
  const places = nodes.map(node => ({ x: node.x as number, y: node.y as number }))
  const reflected = reflectPoints(places, axis)
  if (reflected.every((point, index) => point[axis] === places[index][axis])) return 'aligned'
  nodes.forEach((node, index) => {
    const value = reflected[index][axis]
    if (axis === 'x') {
      node.x = value
      if (node.fx != null) node.fx = value
      if (node.vx != null) node.vx = -node.vx
    } else {
      node.y = value
      if (node.fy != null) node.fy = value
      if (node.vy != null) node.vy = -node.vy
    }
  })
  return 'moved'
}
