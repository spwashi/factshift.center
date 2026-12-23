// Framing: where a thing on the canvas is shown. The page lays boxes over the
// stage (the title, the corners, an open tool), and what is framed goes in the
// clear room they leave, as large as it can be seen there and as near as it can
// stand to where the eye rests, a little above the middle.

export interface Box { x: number; y: number; width: number; height: number }
export interface Spot { x: number; y: number }
/** A camera: canvas units times k, moved by x,y, are the stage's pixels. */
export interface View { k: number; x: number; y: number }
/** How near and how far a thing may be shown. */
export interface Reach { closest: number; farthest: number }
/** What a stage shows: a line, a part of it, or a file's map. */
export type Shown = 'line' | 'part' | 'map'

const clamp = (value: number, low: number, high: number): number => (low > high ? (low + high) / 2 : Math.max(low, Math.min(high, value)))
const right = (box: Box): number => box.x + box.width
const bottom = (box: Box): number => box.y + box.height
const meet = (a: Box, b: Box): boolean => a.x < right(b) && right(a) > b.x && a.y < bottom(b) && bottom(a) > b.y

/**
 * A line is shown half again its size, nearer on a large stage, and never under
 * half of it. A part is taken nearer. A map shows whole, however small that is.
 */
export function reachOf(what: Shown, stage: { width: number; height: number }): Reach {
  if (what === 'map') return { closest: 1.15, farthest: 0 }
  const closest = clamp(Math.min(stage.width / 800, stage.height / 520), 1.5, 2.2)
  return what === 'part' ? { closest: closest + 0.5, farthest: 0.35 } : { closest, farthest: 0.5 }
}

/** Where the eye rests on a stage. */
export const restOf = (stage: Box): Spot => ({ x: stage.x + stage.width / 2, y: stage.y + stage.height * 0.47 })

/** How large something shows in a room, no closer than asked. */
const fitIn = (what: { width: number; height: number }, room: Box, closest: number): number =>
  Math.min(closest, room.width / what.width, room.height / what.height)

/**
 * The middle of something `k` large in a room: where the eye rests, or as near
 * to it as the room allows. Something taller than the room is shown from its top.
 */
const middleIn = (what: { width: number; height: number }, room: Box, rest: Spot, k: number): Spot => ({
  x: clamp(rest.x, room.x + (what.width * k) / 2, right(room) - (what.width * k) / 2),
  y: Math.max(room.y + (what.height * k) / 2, Math.min(bottom(room) - (what.height * k) / 2, rest.y)),
})

// Standing off the middle costs this share of its size for each stage's width it is off.
const ASIDE = 0.45

/**
 * The clear room of a stage that shows something best. Every room worth asking
 * about has each side on the stage's edge or on the edge of a box laid over it.
 */
export function roomFor(what: { width: number; height: number }, stage: Box, covers: readonly Box[], closest: number): Box {
  const over = covers.filter(cover => cover.width > 0 && cover.height > 0 && meet(cover, stage))
  const rest = restOf(stage)
  const lefts = [stage.x, ...over.map(right).filter(x => x > stage.x)]
  const rights = [right(stage), ...over.map(cover => cover.x).filter(x => x < right(stage))]
  const tops = [stage.y, ...over.map(bottom).filter(y => y > stage.y)]
  const bottoms = [bottom(stage), ...over.map(cover => cover.y).filter(y => y < bottom(stage))]
  let best = stage
  let bestWorth = -Infinity
  for (const x of lefts) for (const r of rights) {
    if (r <= x) continue
    for (const y of tops) for (const b of bottoms) {
      if (b <= y) continue
      const room = { x, y, width: r - x, height: b - y }
      const k = fitIn(what, room, closest)
      const middle = middleIn(what, room, rest, k)
      const worth = k / closest - (Math.hypot(middle.x - rest.x, middle.y - rest.y) / stage.width) * ASIDE
      if (worth <= bestWorth || over.some(cover => meet(cover, room))) continue
      best = room
      bestWorth = worth
    }
  }
  return best
}

/** The view that shows a box in the best room of a stage, `pad` canvas units clear on every side. */
export function framing(box: Box, stage: Box, covers: readonly Box[], reach: Reach, pad = 0): View {
  const what = { width: Math.max(1, box.width + pad * 2), height: Math.max(1, box.height + pad * 2) }
  const room = roomFor(what, stage, covers, reach.closest)
  const k = Math.max(reach.farthest, fitIn(what, room, reach.closest))
  const middle = middleIn(what, room, restOf(stage), k)
  return { k, x: middle.x - k * (box.x + box.width / 2), y: middle.y - k * (box.y + box.height / 2) }
}

const shared = (a: Box, b: Box): number => Math.max(0, Math.min(right(a), right(b)) - Math.max(a.x, b.x)) * Math.max(0, Math.min(bottom(a), bottom(b)) - Math.max(a.y, b.y))

/** How far apart two boxes are, edge to edge; 0 when they touch. */
const between = (a: Box, b: Box): number => Math.hypot(Math.max(0, a.x - right(b), b.x - right(a)), Math.max(0, a.y - bottom(b), b.y - bottom(a)))

/**
 * Where a card about something stands: beside it, where it covers least of the
 * page and of the words round it, and above it when nothing decides. Rather
 * than cover a word it stands a little farther off, past the end of the row or
 * the last of the rows. It never covers the thing itself while there is room
 * not to.
 */
export function beside(card: { width: number; height: number }, about: Box, stage: Box, covers: readonly Box[], words: readonly Box[] = [], gap = 12): Spot {
  const { width, height } = card
  const middle = { x: about.x + (about.width - width) / 2, y: about.y + (about.height - height) / 2 }
  const all = [about, ...words]
  const past = {
    left: Math.min(...all.map(box => box.x)) - gap - width,
    right: Math.max(...all.map(right)) + gap,
    top: Math.min(...all.map(box => box.y)) - gap - height,
    bottom: Math.max(...all.map(bottom)) + gap,
  }
  // Beside it first, each side in turn; then level with it or in line with it, farther off.
  const seats: Array<[x: number, y: number, turn: number]> = [
    [middle.x, about.y - gap - height, 0],
    [right(about) + gap, middle.y, 1],
    [about.x - gap - width, middle.y, 1],
    [middle.x, bottom(about) + gap, 2],
    ...(words.length ? [past.right, past.left].flatMap(x => [middle.y, about.y, bottom(about) - height].map(y => [x, y, 1] as [number, number, number])) : []),
    ...(words.length ? [past.bottom, past.top].flatMap(y => [middle.x, about.x].map(x => [x, y, 2] as [number, number, number])) : []),
  ]
  let best = { x: middle.x, y: about.y - gap - height }
  let least = Infinity
  for (const [x, y, turn] of seats) {
    const at = { x: clamp(x, stage.x, right(stage) - width), y: clamp(y, stage.y, bottom(stage) - height) }
    const box = { ...at, width, height }
    const cost = turn * 60 + shared(box, about) * 4 + [...covers, ...words].reduce((sum, cover) => sum + shared(box, cover), 0) + Math.max(0, between(box, about) - gap - 1) * 4
    if (cost >= least) continue
    best = at
    least = cost
  }
  return best
}

/** A box of the canvas as it stands on the stage. */
export const seenAt = (box: Box, view: View): Box => ({ x: view.x + view.k * box.x, y: view.y + view.k * box.y, width: view.k * box.width, height: view.k * box.height })

/** Whether a view shows all of a box, on the stage and clear of what lies over it. */
export function isClear(box: Box, view: View, stage: Box, covers: readonly Box[]): boolean {
  const seen = seenAt(box, view)
  const within = seen.x >= stage.x - 1 && right(seen) <= right(stage) + 1 && seen.y >= stage.y - 1 && bottom(seen) <= bottom(stage) + 1
  return within && !covers.some(cover => meet(cover, seen))
}

/**
 * How much a view shows of what it could show of a box, from 0 to 1: all of it,
 * or, of a box larger than the stage, as much as fills the stage.
 */
export function shareSeen(box: Box, view: View, stage: Box): number {
  const seen = seenAt(box, view)
  const w = Math.min(right(seen), right(stage)) - Math.max(seen.x, stage.x)
  const h = Math.min(bottom(seen), bottom(stage)) - Math.max(seen.y, stage.y)
  return w > 0 && h > 0 ? (w * h) / Math.max(1, Math.min(seen.width * seen.height, stage.width * stage.height)) : 0
}
