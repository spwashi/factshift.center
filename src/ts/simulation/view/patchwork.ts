// A line sewn into one quilt. Every word lies on a patch of its own, a container
// is a block of patches, and what is left over is cut into scraps. It is made
// the way a quilt is taken apart: one straight seam all the way across, then
// each half again, so every patch has straight sides and no dents and nothing is
// left bare. A seam goes through the gap between two words and never through
// one. It leans as far as the gap lets it, by a share its words' names decide,
// so the same line is always cut the same way.
import type { Box, Spot } from './framing.ts'

/** What holds a word: the line itself, or a pair of braces. It decides the cloth (view/cloth.ts). */
export type Holder = 'line' | 'body' | 'mode' | 'scene' | 'concept'
/** A word on its slip, or a container with what it holds. */
export interface Piece { id: string; box: Box; name?: string; holder?: Holder; holds?: Piece[] }
export interface Patch {
  /** Its word's id, or its container's when that is empty. A scrap carries the id it was cut from and a number. */
  id: string
  held: Holder
  /** How many containers it lies in. */
  depth: number
  scrap: boolean
  corners: Spot[]
}
export interface Quilt { edge: Spot[]; patches: Patch[] }

/** The cloth a quilt keeps outside its words, and how much farther any corner may be pulled. */
const MARGIN = 34
const PULL = 16
/** How near a seam comes to a word, and how steeply it may lean. */
const CLEAR = 5
const STEEP = 0.24
/** More cloth than this beside a word is cut off as a scrap, leaving this much. */
const SPARE = 84
const KEPT = 30
/** In its own row a word keeps more on the side with more room, enough for a note beside it (noteBy). */
const SPARE_LONG = 140
const KEPT_LONG = 92
/** A scrap longer than this is cut again, across its length, and a broad one when it is far longer. A large quilt is cut in larger scraps. */
const LONG = 120
const BROAD = 2.3
const SCRAPS_ACROSS = 14

type Axis = 'x' | 'y'
/** What has been sewn so far, and how long a scrap of it may be. */
interface Sewn { patches: Patch[]; long: number }
interface Seam { axis: Axis; at: number; lean: number; mid: number }

/** A name's own number, from 0 to 1, and always the same one. */
export function shareOf(text: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193)
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d)
  return ((hash ^ (hash >>> 13)) >>> 0) / 4294967296
}

const said = ({ id, name = '' }: Piece): string => id + name
const startOf = (box: Box, axis: Axis): number => box[axis]
const endOf = (box: Box, axis: Axis): number => (axis === 'x' ? box.x + box.width : box.y + box.height)
const other = (axis: Axis): Axis => (axis === 'x' ? 'y' : 'x')

export function around(boxes: readonly Box[]): Box {
  const x = Math.min(...boxes.map(box => box.x))
  const y = Math.min(...boxes.map(box => box.y))
  return { x, y, width: Math.max(...boxes.map(box => endOf(box, 'x'))) - x, height: Math.max(...boxes.map(box => endOf(box, 'y'))) - y }
}

const boxOf = (corners: readonly Spot[]): Box => around(corners.map(({ x, y }) => ({ x, y, width: 0, height: 0 })))

/** How far along x a patch goes at a height, or null where it is not. */
function spanAt(corners: readonly Spot[], y: number): [number, number] | null {
  const at = corners.flatMap((from, index) => {
    const to = corners[(index + 1) % corners.length]!
    if ((from.y - y) * (to.y - y) > 0) return []
    return from.y === to.y ? [from.x, to.x] : [from.x + ((y - from.y) / (to.y - from.y)) * (to.x - from.x)]
  })
  return at.length ? [Math.min(...at), Math.max(...at)] : null
}

export type Line = readonly [Spot, Spot]
/** How far along x a straight line goes between two heights, or null when it is never between them. */
function reachBetween([from, to]: Line, top: number, bottom: number): [number, number] | null {
  const [high, low] = from.y < to.y ? [from, to] : [to, from]
  if (high.y > bottom || low.y < top) return null
  const xAt = (y: number): number => (low.y === high.y ? high.x : high.x + ((y - high.y) / (low.y - high.y)) * (low.x - high.x))
  const ends = high.y === low.y ? [high.x, low.x] : [xAt(Math.max(high.y, top)), xAt(Math.min(low.y, bottom))]
  return [Math.min(...ends), Math.max(...ends)]
}

/** The room a note keeps between itself and its word or any line, and between itself and a seam, where a margin is turned under. */
const NOTE_GAP = 4
const NOTE_IN = 8
/**
 * Where a note of this size can stand by its word, inside the patch and clear
 * of every line that crosses it: under the word, or over it, or beside it, and
 * as near the word's middle as there is room. Null when there is none.
 */
export function noteBy(corners: readonly Spot[], word: Box, size: { width: number; height: number }, lines: readonly Line[]): Box | null {
  const { width, height } = size
  const middle = word.x + word.width / 2
  const found: Array<{ x: number; y: number; off: number }> = []
  for (const [y, isLevel] of [[endOf(word, 'y') + NOTE_GAP, false], [word.y - NOTE_GAP - height, false], [word.y + (word.height - height) / 2, true]] as const) {
    // A patch has no dents, so where the note fits along a row is one stretch of it.
    const spans = [y - NOTE_GAP, y + height + NOTE_GAP].map(at => spanAt(corners, at))
    if (!spans[0] || !spans[1]) continue
    const from = Math.max(spans[0][0], spans[1][0]) + NOTE_IN
    const to = Math.min(spans[0][1], spans[1][1]) - NOTE_IN - width
    const struck = lines.map(line => reachBetween(line, y - 1, y + height + 1)).filter(reach => reach !== null)
    if (isLevel) struck.push([word.x, endOf(word, 'x')])
    const [place] = [middle - width / 2, from, to, ...struck.flatMap(([left, right]) => [left - NOTE_GAP - width, right + NOTE_GAP])]
      .filter(x => x >= from && x <= to && struck.every(([left, right]) => x + width <= left - NOTE_GAP + 0.01 || x >= right + NOTE_GAP - 0.01))
      .map(x => ({ x, y, off: Math.abs(x + width / 2 - middle) }))
      .sort((a, b) => a.off - b.off)
    if (place) found.push(place)
  }
  // The first that is right under its word, or over it; else the nearest.
  const best = found.find(({ off }) => off <= word.width / 2) ?? found.sort((a, b) => a.off - b.off)[0]
  return best ? { x: best.x, y: best.y, width, height } : null
}

/** Which side of a seam a spot is on, and how far. */
const pastSeam = ({ axis, at, lean, mid }: Seam, spot: Spot): number => spot[axis] - at - lean * (spot[other(axis)] - mid)

/** Cut a patch along a seam. */
function cut(corners: readonly Spot[], seam: Seam): [Spot[], Spot[]] {
  const before: Spot[] = []
  const after: Spot[] = []
  corners.forEach((from, index) => {
    const to = corners[(index + 1) % corners.length]
    const a = pastSeam(seam, from)
    const b = pastSeam(seam, to)
    if (a <= 0) before.push(from)
    if (a >= 0) after.push(from)
    if ((a < 0 && b > 0) || (a > 0 && b < 0)) {
      const along = a / (a - b)
      const met = { x: from.x + (to.x - from.x) * along, y: from.y + (to.y - from.y) * along }
      before.push(met)
      after.push(met)
    }
  })
  return [before, after]
}

/** How far a seam may lean each way and still pass every word, those before it and those after. */
function leanRoom(seam: Omit<Seam, 'lean'>, before: readonly Box[], after: readonly Box[], clear: number): [number, number] {
  let low = -STEEP
  let high = STEEP
  const across = other(seam.axis)
  // `room` is how far the seam may come toward the word at that corner: up to it from one side, down to it from the other.
  const keep = (box: Box, room: number, below: boolean): void => {
    for (const corner of [startOf(box, across), endOf(box, across)]) {
      const off = corner - seam.mid
      if (Math.abs(off) < 1e-6) continue
      const most = room / off
      if ((off > 0) === below) low = Math.max(low, most)
      else high = Math.min(high, most)
    }
  }
  for (const box of before) keep(box, endOf(box, seam.axis) + clear - seam.at, true)
  for (const box of after) keep(box, startOf(box, seam.axis) - clear - seam.at, false)
  return low <= high ? [Math.min(0, low), Math.max(0, high)] : [0, 0]
}

/** A seam between two groups, leaning as their names say. */
function seamAt(axis: Axis, at: number, before: readonly Box[], after: readonly Box[], clear: number, name: string): Seam {
  const all = around([...before, ...after])
  const across = other(axis)
  const seam = { axis, at, mid: (startOf(all, across) + endOf(all, across)) / 2 }
  const [low, high] = leanRoom(seam, before, after, clear)
  const share = shareOf(name)
  const way = share < 0.5 ? low : high
  // Toward the side its name says, unless there is hardly room to lean that way.
  const lean = (Math.abs(way) < 0.02 ? (way === low ? high : low) : way) * (0.4 + 0.5 * ((share * 7) % 1))
  return { ...seam, lean }
}

interface Gap { axis: Axis; before: Piece[]; after: Piece[]; from: number; to: number }

/** The widest gap a straight seam can take between some things and the rest: in one pass along each axis, by their middles. */
function widestGap(pieces: readonly Piece[]): Gap {
  let best: { axis: Axis; sorted: Piece[]; at: number; from: number; to: number } | undefined
  for (const axis of ['x', 'y'] as const) {
    const middle = ({ box }: Piece): number => startOf(box, axis) + endOf(box, axis)
    const sorted = [...pieces].sort((a, b) => middle(a) - middle(b))
    // Where everything from here on begins.
    const starts = sorted.map(piece => startOf(piece.box, axis))
    for (let index = starts.length - 2; index >= 0; index--) starts[index] = Math.min(starts[index], starts[index + 1])
    let from = -Infinity
    for (let at = 1; at < sorted.length; at++) {
      from = Math.max(from, endOf(sorted[at - 1].box, axis))
      const to = starts[at]
      if (!best || to - from > best.to - best.from + 0.01) best = { axis, sorted, at, from, to }
    }
  }
  const { axis, sorted, at, from, to } = best!
  return { axis, before: sorted.slice(0, at), after: sorted.slice(at), from, to }
}

/** What is left over, cut across until no piece is long: strips, wedges and triangles. */
function scraps(corners: Spot[], from: Omit<Patch, 'corners' | 'scrap'>, into: Sewn, count: { n: number }): void {
  const box = boxOf(corners)
  const [long, short] = box.width >= box.height ? [box.width, box.height] : [box.height, box.width]
  const id = `${from.id}/${count.n++}`
  if (long > into.long && (long > short * 1.5 || long > into.long * BROAD)) {
    const axis: Axis = box.width >= box.height ? 'x' : 'y'
    const share = shareOf(id)
    // A steep cut, so scraps are wedges more often than strips.
    const seam = { axis, at: startOf(box, axis) + long * (0.36 + share * 0.28), mid: startOf(box, other(axis)) + short / 2, lean: (share < 0.5 ? -1 : 1) * (0.25 + 0.5 * ((share * 5) % 1)) }
    const halves = cut(corners, seam)
    if (halves.every(half => half.length > 2)) {
      halves.forEach(half => scraps(half, from, into, count))
      return
    }
  }
  into.patches.push({ ...from, id, scrap: true, corners })
}

/** Lay one word, or one container, on its cloth, and cut off what it does not need. */
function lay(corners: Spot[], piece: Piece, held: Holder, depth: number, into: Sewn): void {
  let kept = corners
  const count = { n: 0 }
  const sides = (['x', 'y'] as const).flatMap(axis => [false, true].map(far => ({ axis, far })))
  const beside = boxOf(corners)
  const isLongAfter = endOf(beside, 'x') - endOf(piece.box, 'x') >= startOf(piece.box, 'x') - startOf(beside, 'x')
  for (const { axis, far } of sides) {
    const cloth = boxOf(kept)
    const spare = far ? endOf(cloth, axis) - endOf(piece.box, axis) : startOf(piece.box, axis) - startOf(cloth, axis)
    const isLong = !piece.holder && axis === 'x' && far === isLongAfter
    if (spare <= (isLong ? SPARE_LONG : SPARE)) continue
    const name = `${said(piece)}${axis}${far}`
    const off = (isLong ? KEPT_LONG : KEPT) + shareOf(name) * 20
    const at = far ? endOf(piece.box, axis) + off : startOf(piece.box, axis) - off
    const [before, after] = cut(kept, seamAt(axis, at, far ? [piece.box] : [], far ? [] : [piece.box], CLEAR, name))
    const [rest, scrap] = far ? [before, after] : [after, before]
    if (rest.length < 3 || scrap.length < 3) continue
    kept = rest
    scraps(scrap, { id: piece.id, held, depth }, into, count)
  }
  if (piece.holder) sew(kept, piece.holds ?? [], piece.holder, depth + 1, into, piece.id)
  else into.patches.push({ id: piece.id, held, depth, scrap: false, corners: kept })
}

function sew(corners: Spot[], pieces: readonly Piece[], held: Holder, depth: number, into: Sewn, id: string): void {
  if (!pieces.length) {
    into.patches.push({ id, held, depth, scrap: false, corners })
    return
  }
  if (pieces.length === 1) {
    lay(corners, pieces[0], held, depth, into)
    return
  }
  const { axis, before, after, from, to } = widestGap(pieces)
  const boxes = (group: readonly Piece[]): Box[] => group.map(piece => piece.box)
  const names = `${before.map(said).join()}|${after.map(said).join()}`
  // Two that overlap are parted down the middle of what they share.
  const clear = Math.min(CLEAR, Math.max(0, (to - from) / 2 - 0.5))
  const [one, two] = cut(corners, seamAt(axis, (from + to) / 2, boxes(before), boxes(after), clear, names))
  sew(one, before, held, depth, into, id)
  sew(two, after, held, depth, into, id)
}

/** Cut a quilt for a line. */
export function quiltFor(pieces: readonly Piece[]): Quilt | null {
  if (!pieces.length) return null
  const { x, y, width, height } = around(pieces.map(piece => piece.box))
  const names = pieces.map(said).join()
  const out = (corner: string): number => MARGIN + shareOf(names + corner) * PULL
  const edge = [
    { x: x - out('ax'), y: y - out('ay') },
    { x: x + width + out('bx'), y: y - out('by') },
    { x: x + width + out('cx'), y: y + height + out('cy') },
    { x: x - out('dx'), y: y + height + out('dy') },
  ]
  const into: Sewn = { patches: [], long: Math.max(LONG, Math.hypot(width, height) / SCRAPS_ACROSS) }
  sew(edge, pieces, 'line', 0, into, 'line')
  return { edge, patches: into.patches }
}

/** Put words and containers inside the smallest container each lies in. */
export function nest(words: readonly Piece[], wells: readonly Piece[]): Piece[] {
  const size = ({ box }: Piece): number => box.width * box.height
  const holds = ({ box }: Piece, x: number, y: number): boolean => x > box.x && x < box.x + box.width && y > box.y && y < box.y + box.height
  const nested = [...wells].sort((a, b) => size(a) - size(b)).map(well => ({ ...well, holds: [] as Piece[] }))
  const top: Piece[] = []
  const place = (piece: Piece, from: number): void => {
    const { x, y, width, height } = piece.box
    const home = nested.slice(from).find(well => well !== piece && holds(well, x + width / 2, y + height / 2))
    if (home) home.holds.push(piece)
    else top.push(piece)
  }
  words.forEach(word => place(word, 0))
  nested.forEach((well, index) => place(well, index + 1))
  // A container reaches as far as what it holds does, so no seam is cut between them.
  for (const well of nested) if (well.holds.length) well.box = around([well.box, ...well.holds.map(piece => piece.box)])
  return top
}
