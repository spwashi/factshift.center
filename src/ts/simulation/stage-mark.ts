// Where a node with no other home rests, and where new nodes are placed. The
// stage is a stage: it has nine marked areas, named as a stage manager names
// them, from the actor's side, so stage right is on the reader's left and up
// is away from the house. With a line held, the line has center stage and
// whatever is not in it waits in the wings, in the widest free band beside or
// below the line. A hand can move the mark; it stays where it was put.
//
// Places are shares of the stage, so a mark survives a phone turning.
import type { FactshiftRegion } from '../types/global'
import type { Box } from './view/framing'

export interface StageMark {
  x: number
  y: number
  /** The mark's name, as a stage manager would say it. */
  name: string
}

const COLUMNS = [0.2, 0.5, 0.8]
const ROWS = [0.2, 0.5, 0.8]
const NAMES = [
  ['up right', 'up center', 'up left'],
  ['right', 'center', 'left'],
  ['down right', 'down center', 'down left'],
]
const KEY = 'factshift.stage-mark'
/** The least room a band needs to count as wings. */
const WINGS_MIN = 130
/** The least room below the line worth waiting in. */
const BAND_MIN = 40

/** The nine marks of a stage. */
export function stageMarks(stage: Box): StageMark[] {
  return ROWS.flatMap((row, r) => COLUMNS.map((column, c) => ({ x: stage.x + column * stage.width, y: stage.y + row * stage.height, name: NAMES[r][c] })))
}

/** The nearest of the nine within `reach`, if any. */
export function markNear(x: number, y: number, stage: Box, reach: number): StageMark | undefined {
  let best: StageMark | undefined
  let nearest = reach
  for (const mark of stageMarks(stage)) {
    const away = Math.hypot(mark.x - x, mark.y - y)
    if (away <= nearest) {
      nearest = away
      best = mark
    }
  }
  return best
}

let moved: { x: number; y: number; name: string } | null = (() => {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) || 'null')
    return kept && typeof kept.x === 'number' && typeof kept.y === 'number' ? { x: kept.x, y: kept.y, name: String(kept.name ?? 'the mark') } : null
  } catch {
    return null
  }
})()

const listeners = new Set<() => void>()
export const onStageChanged = (listener: () => void): void => { listeners.add(listener) }
export const stageChanged = (): void => listeners.forEach(listener => listener())

function keep(): void {
  try {
    if (moved) localStorage.setItem(KEY, JSON.stringify(moved))
    else localStorage.removeItem(KEY)
  } catch {
    // A private window keeps nothing. The mark holds for this visit.
  }
}

export const markWasMoved = (): boolean => moved !== null

/** Put the mark here, by a hand. */
export function moveMark(x: number, y: number, stage: Box, name: string): void {
  moved = { x: (x - stage.x) / stage.width, y: (y - stage.y) / stage.height, name }
  keep()
  stageChanged()
}

/** Give the mark back to the stage. */
export function releaseMark(): void {
  moved = null
  keep()
  stageChanged()
}

/** The line's own footprint: what its regions cover. */
export function lineBox(regions: FactshiftRegion[]) {
  const line = regions.filter(region => region.id.startsWith('anatomy') && !region.empty)
  if (!line.length) return null
  const left = Math.min(...line.map(region => region.x))
  const top = Math.min(...line.map(region => region.y))
  const right = Math.max(...line.map(region => region.x + region.width))
  const bottom = Math.max(...line.map(region => region.y + region.height))
  return { left, top, right, bottom }
}

/** Where the stage's loose nodes rest now. `center` is the stage's own middle, or an address's ?center=. `screen` is the window's own size. */
export function currentMark(regions: FactshiftRegion[], stage: Box, center: [number, number], screen: { width: number; height: number } = stage): StageMark {
  if (moved) return { x: stage.x + moved.x * stage.width, y: stage.y + moved.y * stage.height, name: moved.name }
  const { width, height } = screen
  const box = lineBox(regions)
  if (!box) return { x: center[0], y: center[1], name: 'center' }
  const left = box.left - stage.x
  const right = stage.x + stage.width - box.right
  const below = stage.y + stage.height - box.bottom
  // Stage right is the reader's left. Short landscape screens get wings slightly sooner.
  const wingsMin = height <= 520 && width > height ? 104 : WINGS_MIN
  if (Math.max(left, right) >= wingsMin) {
    const midY = Math.max(stage.y + 40, Math.min(stage.y + stage.height - 46, (box.top + box.bottom) / 2))
    return left >= right
      ? { x: box.left - left / 2, y: midY, name: 'the wings, stage right' }
      : { x: box.right + right / 2, y: midY, name: 'the wings, stage left' }
  }
  // A phone's line fills the stage, so what is loose waits in whatever is left below it,
  // clear of the bottom focal/held-expressions chrome on narrow or short viewports.
  const bottomGuard = height <= 520 && width > height
    ? 46
    : width <= 520
      ? 76
      : width <= 820
        ? 62
        : 28
  // The chrome is as tall as it is, however near the stage is shown.
  const usableBelow = below - bottomGuard * (stage.height / height)
  if (usableBelow >= BAND_MIN) return { x: stage.x + stage.width / 2, y: box.bottom + usableBelow / 2, name: 'down center' }
  return { x: center[0], y: center[1], name: 'center' }
}

/** The next of the nine after the mark, for a hand with no pointer. */
export function nextMark(current: StageMark, stage: Box): StageMark {
  const all = stageMarks(stage)
  const at = all.findIndex(mark => mark.name === current.name)
  return all[(at + 1) % all.length]
}

const HEX_DIRS: ReadonlyArray<readonly [number, number]> = [
  [0, -1], [-1, 0], [-1, 1], [0, 1], [1, 0], [1, -1],
]

/**
 * The nth seat of a hexagonal lattice around a point.
 * 0 is the center. Ring k holds 6k sites. The ring index is lattice distance,
 * not a constant Euclidean radius: corners of a ring sit farther from the
 * center than the middles of its sides. Sites are walked in order, one index
 * each, and the next batch continues the count.
 */
export function latticeSeat(n: number, center: { x: number; y: number }, spacing: number): { x: number; y: number } {
  if (n <= 0) return { x: center.x, y: center.y }
  let ring = 1
  let covered = 1
  while (covered + 6 * ring <= n) {
    covered += 6 * ring
    ring += 1
  }
  let q = ring
  let r = 0
  let left = n - covered
  for (const [dq, dr] of HEX_DIRS) {
    const take = Math.min(ring, left)
    q += dq * take
    r += dr * take
    left -= take
    if (left === 0) break
  }
  return {
    x: center.x + spacing * (q + r / 2),
    y: center.y + spacing * (Math.sqrt(3) / 2) * r,
  }
}

/** The next lattice seat that is not blocked and not already occupied.
 *  Search starts at `start` and walks forward. It does not look backward for
 *  an earlier gap. If every try is taken, the last seat is returned even when
 *  it is still blocked or crowded.
 */
export function nextOpenSeat(
  start: number,
  center: { x: number; y: number },
  spacing: number,
  occupied: Array<{ x: number; y: number; r: number }>,
  arrive: number,
  blocked: (seat: { x: number; y: number }) => boolean,
  tries = 400,
): { x: number; y: number; at: number } {
  let at = start
  let seat = latticeSeat(at, center, spacing)
  const crowded = (point: { x: number; y: number }) => occupied.some(body => {
    const reach = body.r + arrive
    const dx = point.x - body.x
    const dy = point.y - body.y
    return dx * dx + dy * dy < reach * reach
  })
  for (let n = 0; n < tries && (blocked(seat) || crowded(seat)); n += 1) {
    at += 1
    seat = latticeSeat(at, center, spacing)
  }
  return { x: seat.x, y: seat.y, at }
}
