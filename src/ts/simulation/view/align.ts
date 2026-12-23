// What a word lines up by, and what it is near enough to line up with. Two
// words share an edge when their first letters do, and a line when their
// letters stand on it: the paper round them, and the marks beside them, do not
// count. Pure.

export interface Stance {
  id: string
  /** Where its first letter begins, and the baseline it stands on. */
  edge: number
  base: number
  /** All of it across, marks and all. */
  left: number
  right: number
}

export interface Aligned {
  dx: number
  dy: number
  /** The edge it now shares, and the baselines that edge runs between. */
  edge?: { x: number; from: number; to: number }
  /** The baseline it now shares, and how far that runs. */
  line?: { y: number; from: number; to: number }
}

/** The nearest of these to `at`, no farther than `within`; the closer word's of two as near. */
function nearest(at: number, others: ReadonlyArray<{ value: number; far: number }>, within: number): number | null {
  let best: { value: number; far: number } | null = null
  for (const other of others) {
    const off = Math.abs(other.value - at)
    if (off > within) continue
    const now = best ? Math.abs(best.value - at) : Infinity
    if (off < now - 0.5 || (off < now + 0.5 && other.far < best!.far)) best = other
  }
  return best && best.value
}

export function alignTo(moving: Stance, others: readonly Stance[], within: number): Aligned {
  const x = nearest(moving.edge, others.map(each => ({ value: each.edge, far: Math.abs(each.base - moving.base) })), within)
  const y = nearest(moving.base, others.map(each => ({ value: each.base, far: Math.abs(each.edge - moving.edge) })), within)
  const base = y ?? moving.base
  const dx = x === null ? 0 : x - moving.edge
  const found: Aligned = { dx, dy: base - moving.base }
  if (x !== null) {
    const bases = [base, ...others.filter(each => Math.abs(each.edge - x) < 1).map(each => each.base)]
    found.edge = { x, from: Math.min(...bases), to: Math.max(...bases) }
  }
  if (y !== null) {
    const row = others.filter(each => Math.abs(each.base - y) < 1)
    found.line = { y, from: Math.min(moving.left + dx, ...row.map(each => each.left)), to: Math.max(moving.right + dx, ...row.map(each => each.right)) }
  }
  return found
}
