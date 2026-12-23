// Where a line between two words is drawn. Film hides nothing behind it, so a
// line does not pass under a word: it stops short of its paper and goes on past
// it, as a rule in print is broken for the type it would strike.
//
// Pure. A line is straight, and what it must not strike are upright boxes.
import type { Box } from './framing.ts'
import type { Spot } from './slip.ts'

/** The stretch of from..to that a box covers, as shares of the way along, or null when they miss. */
function covered(from: Spot, to: Spot, box: Box, pad: number): [number, number] | null {
  let enter = 0
  let leave = 1
  for (const [start, end, low, high] of [
    [from.x, to.x, box.x - pad, box.x + box.width + pad],
    [from.y, to.y, box.y - pad, box.y + box.height + pad],
  ]) {
    const run = end - start
    if (Math.abs(run) < 1e-9) {
      if (start <= low || start >= high) return null
      continue
    }
    const [near, far] = [(low - start) / run, (high - start) / run].sort((a, b) => a - b)
    enter = Math.max(enter, near)
    leave = Math.min(leave, far)
    if (enter >= leave) return null
  }
  return [enter, leave]
}

/** The pieces of a line that are drawn, in order: all of it when nothing is in the way. A piece shorter than `least` is left out. */
export function clearRuns(from: Spot, to: Spot, boxes: readonly Box[], pad = 4, least = 4): Array<[Spot, Spot]> {
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  if (!length) return []
  const at = (share: number): Spot => ({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share })
  const runs: Array<[Spot, Spot]> = []
  let start = 0
  const close = (end: number) => {
    if ((end - start) * length >= least) runs.push([at(start), at(end)])
  }
  for (const [enter, leave] of boxes.map(box => covered(from, to, box, pad)).filter(hit => hit !== null).sort((a, b) => a[0] - b[0])) {
    if (enter > start) close(enter)
    start = Math.max(start, leave)
  }
  if (start < 1) close(1)
  return runs
}
