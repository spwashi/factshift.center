export type FieldTie = { x: number; y: number; dx: number; dy: number; pull: number };

/** Smooth signed pull along each segment. A finite kernel bounds the work
 * per tie. The grid follows the scene, so panning never changes the field. */
export function samplePull(ties: FieldTie[]) {
  if (!ties.length) return null;
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const { x, y, dx, dy } of ties) {
    left = Math.min(left, x, x + dx);
    top = Math.min(top, y, y + dy);
    right = Math.max(right, x, x + dx);
    bottom = Math.max(bottom, y, y + dy);
  }
  const step = Math.max(10, (right - left) / 110, (bottom - top) / 80);
  const radius = Math.max(105, step * 4);
  const x0 = left - radius - step, y0 = top - radius - step;
  const w = Math.ceil((right + radius - x0) / step) + 1;
  const h = Math.ceil((bottom + radius - y0) / step) + 1;
  const grid = new Array<number>(w * h).fill(0);
  for (const { x, y, dx, dy, pull } of ties) {
    const length2 = dx * dx + dy * dy;
    const weight = Math.sign(pull) * Math.log1p(Math.abs(pull));
    const i0 = Math.floor((Math.min(x, x + dx) - radius - x0) / step);
    const i1 = Math.ceil((Math.max(x, x + dx) + radius - x0) / step);
    const j0 = Math.floor((Math.min(y, y + dy) - radius - y0) / step);
    const j1 = Math.ceil((Math.max(y, y + dy) + radius - y0) / step);
    for (let j = j0; j < j1; j++) {
      for (let i = i0; i < i1; i++) {
        const u = x0 + (i + .5) * step - x, v = y0 + (j + .5) * step - y;
        const t = length2 ? Math.min(1, Math.max(0, (u * dx + v * dy) / length2)) : 0;
        const r2 = ((u - t * dx) ** 2 + (v - t * dy) ** 2) / (radius * radius);
        if (r2 < 1) grid[j * w + i] += weight * (1 - r2) ** 3;
      }
    }
  }
  return { transform: `translate(${x0} ${y0}) scale(${step})`, w, h, grid };
}
