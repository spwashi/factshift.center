// The lines raked around a line's words, as sand is raked around stones, or
// stitched through the cloth they lie on. With nothing in the way they are
// straight. They part around every word, and each mark bends them as it moves
// words (operator-physics.ts): where a line bends, something is bending it.
//
// They are the level lines of one surface. Far from everything it only slopes,
// so its levels are straight and evenly apart; at a word it is flat, halfway
// between two levels, so no line can enter it; a mark is a dent, a rise, a turn
// or a ripple in it. A pair of braces lets through a share of what is on its
// other side.
import type { Box, Spot } from './framing.ts'

/** A word as the lines meet it: where it stands, and the marks before it. */
export interface Stone { box: Box; marks?: string }

/** How far apart the lines are, how near they pass a word, and how soon they are straight again. */
const GAP = 11
const NEAR = 10
const PART = 76
/** The table right against a word is as level as the word is. */
const EDGE = 2
/** No line goes between two words nearer than this, or on a coarse table twice as far as it keeps from one. */
const BETWEEN = 12
/** How far a mark reaches past its word, and the share of it that comes through a pair of braces. */
const REACH = 124
const SHARE = 0.45
const RIM = 16
const ROOM = REACH + 24
/** How finely the surface is measured, and in how many places at most: past that everything is raked coarser. */
const STEP = 5
const PLACES = 90000
const COARSEST = 2.5
/** The surface begins and ends at every twelfth place. */
const BLOCK = 12
/** A line that goes around less than this is a speck, and is left out. */
const SPECK = 8
/** How far a line may pass from a spot of it that is left out. */
const STRAIGHT = 0.12

export const LINE_LOOKS = ['smooth', 'raked'] as const
export type LineLook = typeof LINE_LOOKS[number]

/** The lines, how far apart they are where nothing bends them, and the box past which nothing does. */
export interface Raked { lines: Spot[][]; gap: number; box: Box }

const far = (dx: number, dy: number): number => Math.sqrt(dx * dx + dy * dy)
/** From 1 at the word to 0 at its reach, level at both ends. */
const fade = (t: number): number => (t >= 1 ? 0 : (1 - t * t) ** 2)
const mid = ({ x, y, width, height }: Box): Spot => ({ x: x + width / 2, y: y + height / 2 })
/** How far a spot is outside a box; less than 0 inside. */
function outOf(box: Box, x: number, y: number): number {
  const dx = Math.abs(x - box.x - box.width / 2) - box.width / 2
  const dy = Math.abs(y - box.y - box.height / 2) - box.height / 2
  return dx > 0 && dy > 0 ? far(dx, dy) : Math.max(dx, dy)
}

/** A spot near a marked word: how far it is from the word's middle and past its edge, how near that is, from 1 to 0, and the way the word leans. */
interface Around { dx: number; dy: number; out: number; near: number; way: number }
const turned = ({ dx, dy }: Around, angle: number): number => dx * Math.sin(angle) + dy * (Math.cos(angle) - 1)

/** What each mark adds to the surface around its word. */
const BENDS: Readonly<Record<string, (at: Around) => number>> = {
  '.': ({ near }) => -24 * near,
  $: ({ near }) => -40 * near,
  '^': ({ near }) => 24 * near,
  '*': ({ dy, near }) => 0.62 * dy * near,
  '!': ({ dy, near }) => -0.72 * dy * near,
  '~': ({ dx, dy, near }) => 7 * Math.sin((dx + dy * 0.4) / 9) * near,
  '#': ({ dy, out, near }) => (out * 0.9 - dy) * Math.min(1, near * 1.6),
  '?': at => turned(at, 2.2 * at.near),
  '@': at => turned(at, -at.way * at.near),
  '&': at => turned(at, -at.way * at.near),
}
/** The marks that hold still: around them the lines run straight again. */
const STILLS = '%='

/** The slope from one spot to another, never steeper than a line can lean; up a little when there is nowhere to go. */
function wayTo(from: Spot, to: Spot): number {
  if (far(to.x - from.x, to.y - from.y) < GAP) return -0.4
  const way = Math.atan2(to.y - from.y, to.x - from.x)
  const lean = way > Math.PI / 2 ? way - Math.PI : way < -Math.PI / 2 ? way + Math.PI : way
  return Math.max(-1.05, Math.min(1.05, lean))
}

/** The slope to the nearest of some others, or none when there is no other. */
function wayToNext(from: Spot, others: readonly Spot[]): number {
  let next: Spot | undefined
  let least = Infinity
  for (const other of others) {
    const away = far(other.x - from.x, other.y - from.y)
    if (away > 0 && away < least) [next, least] = [other, away]
  }
  return next ? wayTo(from, next) : 0
}

/** Whether a pair's rim comes within a mark's reach of its word: not when all that reach is inside it, nor when all of it is outside. */
function isRimNear(pair: Box, box: Box): boolean {
  const away = REACH + RIM
  const [left, right, top, bottom] = [box.x - away, box.x + box.width + away, box.y - away, box.y + box.height + away]
  const isPast = left > pair.x + pair.width || right < pair.x || top > pair.y + pair.height || bottom < pair.y
  const isWithin = left > pair.x && right < pair.x + pair.width && top > pair.y && bottom < pair.y + pair.height
  return !isPast && !isWithin
}

/** How far inside a pair of braces a spot is: 1 within, 0 without, and between the two across its rim. */
function inside(pair: Box, x: number, y: number): number {
  const t = Math.min(1, Math.max(0, 0.5 - outOf(pair, x, y) / RIM))
  return t * t * (3 - 2 * t)
}

/** Boxes with no room for a line between them, together: a word and the note by it, or a row of type. */
function heaps(boxes: readonly Box[], between: number): Box[][] {
  const heapOf = boxes.map((_, index) => index)
  const headOf = (index: number): number => {
    let at = index
    while (heapOf[at] !== at) at = heapOf[at] = heapOf[heapOf[at]!]!
    return at
  }
  boxes.forEach((box, index) => {
    for (let at = 0; at < index; at++) {
      const other = boxes[at]!
      if (Math.max(box.x - other.x - other.width, other.x - box.x - box.width, box.y - other.y - other.height, other.y - box.y - box.height) < between) heapOf[headOf(index)] = headOf(at)
    }
  })
  const found = new Map<number, Box[]>()
  boxes.forEach((box, index) => found.set(headOf(index), [...(found.get(headOf(index)) ?? []), box]))
  return [...found.values()]
}

export function rake(stones: readonly Stone[], pairs: readonly Box[]): Raked {
  if (!stones.length) return { lines: [], gap: GAP, box: { x: 0, y: 0, width: 0, height: 0 } }
  const ends = {
    left: Math.min(...stones.map(({ box }) => box.x)) - ROOM,
    top: Math.min(...stones.map(({ box }) => box.y)) - ROOM,
    right: Math.max(...stones.map(({ box }) => box.x + box.width)) + ROOM,
    bottom: Math.max(...stones.map(({ box }) => box.y + box.height)) + ROOM,
  }
  // By halves, so the lines do not draw apart little by little while a word is carried off.
  const coarse = Math.min(COARSEST, Math.max(1, Math.ceil(Math.sqrt(((ends.right - ends.left) * (ends.bottom - ends.top)) / (STEP * STEP * PLACES)) * 2) / 2))
  const step = STEP * coarse
  // Measured from the same places as it was when a word has only moved a little, so a line far from that word is the same line.
  const block = step * BLOCK
  const left = Math.floor(ends.left / block) * block
  const top = Math.floor(ends.top / block) * block
  const wide = Math.ceil((ends.right - left) / block) * block
  const high = Math.ceil((ends.bottom - top) / block) * block
  const gap = GAP * coarse
  // Marks bend it over a long way, so what they do is measured in every other place, and words in all of them.
  const half = { step: step * 2, across: Math.ceil(wide / step / 2) + 1, down: Math.ceil(high / step / 2) + 1 }
  const whole = { step, across: half.across * 2 - 1, down: half.down * 2 - 1 }
  const middle = { x: left + wide / 2, y: top + high / 2 }

  /** Every place on a grid within a distance of a box. */
  const about = ({ step, across, down }: typeof whole, box: Box, within: number, at: (index: number, x: number, y: number, out: number) => void): void => {
    const on = (along: number, last: number): number => Math.min(last, Math.max(0, Math.round(along / step)))
    const x0 = on(box.x - within - left, across - 1)
    const x1 = on(box.x + box.width + within - left, across - 1)
    const y1 = on(box.y + box.height + within - top, down - 1)
    for (let row = on(box.y - within - top, down - 1); row <= y1; row++) for (let col = x0; col <= x1; col++) {
      const x = left + col * step
      const y = top + row * step
      const out = Math.max(0, outOf(box, x, y))
      if (out < within) at(row * across + col, x, y, out)
    }
  }

  const bent = new Float32Array(half.across * half.down)
  const still = new Float32Array(bent.length).fill(1)
  const gathered = stones.filter(({ marks }) => marks?.includes('&')).map(({ box }) => mid(box))
  for (const { box, marks = '' } of stones) {
    if (!marks) continue
    const from = mid(box)
    // The braces whose rim it reaches.
    const crossed = pairs.filter(pair => isRimNear(pair, box)).map(pair => ({ pair, within: outOf(pair, from.x, from.y) < 0 ? 1 : 0 }))
    const bends = [...marks].filter(mark => BENDS[mark]).map(mark => ({ bend: BENDS[mark]!, way: mark === '&' ? wayToNext(from, gathered) : mark === '@' ? wayTo(from, middle) : 0 }))
    const stills = [...marks].filter(mark => STILLS.includes(mark)).length
    const at: Around = { dx: 0, dy: 0, out: 0, near: 0, way: 0 }
    about(half, box, REACH, (index, x, y, out) => {
      let near = fade(out / REACH)
      for (const { pair, within } of crossed) near *= 1 - (1 - SHARE) * Math.abs(inside(pair, x, y) - within)
      at.dx = x - from.x
      at.dy = y - from.y
      at.out = out
      at.near = near
      for (const { bend, way } of bends) {
        at.way = way
        bent[index]! += bend(at)
      }
      if (stills) still[index]! *= (1 - near) ** stills
    })
  }
  for (let at = 0; at < bent.length; at++) bent[at]! *= still[at]!

  const { across, down } = whole
  const surface = new Float32Array(across * down)
  for (let row = 0, at = 0; row < down; row++) {
    const above = (row >> 1) * half.across
    const below = above + (row % 2) * half.across
    for (let col = 0; col < across; col++, at++) {
      const before = col >> 1
      const after = before + (col % 2)
      surface[at] = top + row * step + (bent[above + before]! + bent[above + after]! + bent[below + before]! + bent[below + after]!) / 4
    }
  }

  const weight = new Float32Array(surface.length)
  const held = new Float32Array(surface.length)
  const heightAt = ({ x, y }: Spot): number => surface[Math.round((y - top) / step) * across + Math.round((x - left) / step)]!
  // Raked coarser, every square a word lies in is level, so a line cannot cut its corner.
  const edge = coarse > 1 ? step * Math.SQRT2 : EDGE
  for (const heap of heaps(stones.map(({ box }) => box), Math.max(BETWEEN, edge * 2))) {
    // One height for all of them, halfway between two levels.
    const level = (Math.floor(heap.reduce((sum, box) => sum + heightAt(mid(box)), 0) / heap.length / gap) + 0.5) * gap
    for (const box of heap) about(whole, box, PART, (index, _x, _y, out) => {
      const pull = Math.min(1e4, ((NEAR * (1 - out / PART)) / Math.max(out - edge, 0.05)) ** 2)
      weight[index]! += pull
      held[index]! += pull * level
    })
  }
  for (let at = 0; at < surface.length; at++) surface[at] = (surface[at]! + held[at]!) / (1 + weight[at]!)
  return { lines: levels(surface, across, down, gap).map(line => line.map(({ x, y }) => ({ x: left + x * step, y: top + y * step }))), gap, box: { x: left, y: top, width: (across - 1) * step, height: (down - 1) * step } }
}

/** The level lines of a measured surface, each from end to end or all the way around. */
function levels(surface: Float32Array, across: number, down: number, gap: number): Spot[][] {
  // An edge of the grid runs along its row or down its column. The levels that cross one are next to each other, so each is found by its number.
  const lowest = new Int32Array(across * down * 2)
  const first = new Int32Array(across * down * 2 + 1)
  const xs: number[] = []
  const ys: number[] = []
  const cross = (edge: number, from: number, to: number, col: number, row: number): void => {
    first[edge] = xs.length
    const low = Math.ceil((Math.min(from, to) - 1e-4) / gap)
    const end = Math.ceil((Math.max(from, to) - 1e-4) / gap)
    lowest[edge] = low
    for (let n = low; n < end; n++) {
      const along = (n * gap + 1e-4 - from) / (to - from)
      xs.push(edge % 2 ? col : col + along)
      ys.push(edge % 2 ? row + along : row)
    }
  }
  for (let at = 0, row = 0; row < down; row++) for (let col = 0; col < across; col++, at++) {
    const here = surface[at]!
    cross(at * 2, here, col < across - 1 ? surface[at + 1]! : here, col, row)
    cross(at * 2 + 1, here, row < down - 1 ? surface[at + across]! : here, col, row)
  }
  first[across * down * 2] = xs.length

  const one = new Int32Array(xs.length).fill(-1)
  const two = new Int32Array(xs.length).fill(-1)
  const join = (a: number, b: number): void => {
    if (one[a]! < 0) one[a] = b
    else two[a] = b
    if (one[b]! < 0) one[b] = a
    else two[b] = a
  }
  const met = [0, 0, 0, 0]
  for (let row = 0; row < down - 1; row++) for (let col = 0; col < across - 1; col++) {
    const at = row * across + col
    const a = surface[at]!
    const b = surface[at + 1]!
    const c = surface[at + across + 1]!
    const d = surface[at + across]!
    const sides = [at * 2, (at + 1) * 2 + 1, (at + across) * 2, at * 2 + 1] as const
    const end = Math.ceil((Math.max(a, b, c, d) - 1e-4) / gap)
    for (let n = Math.ceil((Math.min(a, b, c, d) - 1e-4) / gap); n < end; n++) {
      let count = 0
      for (const side of sides) {
        const spot = first[side]! + n - lowest[side]!
        if (n >= lowest[side]! && spot < first[side + 1]!) met[count++] = spot
      }
      if (count === 2) join(met[0]!, met[1]!)
      else if (count === 4) {
        // Two of the level cross one square: which corners they part is the middle's to say.
        const level = n * gap + 1e-4
        const isAlike = (a + b + c + d) / 4 > level === a > level
        join(met[0]!, met[isAlike ? 1 : 3]!)
        join(met[2]!, met[isAlike ? 3 : 1]!)
      }
    }
  }

  const lines: Spot[][] = []
  const seen = new Uint8Array(xs.length)
  const walk = (from: number): void => {
    const line: number[] = []
    let here = from
    while (here >= 0 && !seen[here]) {
      seen[here] = 1
      line.push(here)
      const [a, b] = [one[here]!, two[here]!]
      here = a >= 0 && !seen[a] ? a : b
    }
    if (line.length <= SPECK) return
    // All the way around: the end is the beginning.
    const last = line[line.length - 1]!
    if (one[last] === from || two[last] === from) line.push(from)
    lines.push(turns(line, xs, ys))
  }
  for (let spot = 0; spot < xs.length; spot++) if (two[spot]! < 0 && !seen[spot]) walk(spot)
  for (let spot = 0; spot < xs.length; spot++) if (!seen[spot]) walk(spot)
  return lines
}

/** A line by the spots it turns at. */
function turns(line: readonly number[], xs: readonly number[], ys: readonly number[]): Spot[] {
  const kept: Spot[] = [{ x: xs[line[0]!]!, y: ys[line[0]!]! }]
  for (let index = 1; index < line.length - 1; index++) {
    const from = kept[kept.length - 1]!
    const [x, y] = [xs[line[index]!]!, ys[line[index]!]!]
    const [dx, dy] = [xs[line[index + 1]!]! - from.x, ys[line[index + 1]!]! - from.y]
    if (Math.abs((x - from.x) * dy - (y - from.y) * dx) > (STRAIGHT / STEP) * far(dx, dy)) kept.push({ x, y })
  }
  const last = line[line.length - 1]!
  kept.push({ x: xs[last]!, y: ys[last]! })
  return kept
}
