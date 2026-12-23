// A line set as a page of type. Nothing is drawn to say what belongs to what:
// words that share an edge share a depth, and words that share a baseline are
// read together.
//
//   garden                         the line's word, large, on the left edge
//   { soil  rain  sun }            what it holds: its letters on the same edge,
//                                  its brace hung in the margin
//   { morning  { coffee  walk }    a word that holds something starts a row, and
//     evening  { soup  film } }    what it holds stands at a stop they all share
//   ( tonight )  < rest >          what applies to it, and what it is for
//
// On a narrow page what a word holds stands under it instead, a brace in.
//
// A mark hangs past the edge as a quotation mark does, so the letters line up
// and not the marks. Parts run in on one row while there is room; a list that
// needs more is set in columns, and a sentence wraps, never leaving one word
// alone on its last row. Every baseline is on one grid. A picture stands over
// its word, and the page opens above that row for it.
//
// Pure: sizes in, places out. modes/spw/line-typeset.ts measures the slips.
import { CLOSE, sheetOf, type Paper, type Spot } from './slip.ts'
import { wordsHeight, wordsOf } from './picture.ts'
import type { Pair } from './braces.ts'

/** A slip, and what it holds in the order the line writes it. */
export interface Piece {
  id: string
  size: number
  paper: Paper
  /** The marks riding it, either side. */
  before: number
  after: number
  /** What the line writes before its word, and after it. */
  lead: Group[]
  holds: Group[]
  /** What it is joined to (a & b). */
  next?: Piece
  /** Room over it for a name it is bound to. */
  head?: number
  /** Read more than placed (a field, a sentence): it takes a row of its own. */
  own?: boolean
}

/** A pair of braces and what is written in it. `flows`: an arrow runs from each part to the next. */
export interface Group {
  id: string
  pair: Pair
  flows: boolean
  parts: Piece[]
  /** How wide a hand has made it. */
  measure?: number
}

interface Box { x: number; y: number; width: number; height: number }

export interface Page {
  /** Where the middle of each slip stands. */
  at: Map<string, Spot>
  /** What each pair of braces closes on. */
  boxes: Map<string, Box>
  /** The baseline each slip stands on. */
  lines: Map<string, number>
  /** All of it: its letters begin at 0, and what hangs stands left of that. */
  box: Box
}

/** What a line is set in: its own word, and everything it holds, in one size and two weights. */
export const TITLE = 30
export const TEXT = 15
/** Half a line: every baseline is a whole number of these below the first. */
export const UNIT = 18
const ROW = 2 * UNIT
// Between two slips on a row: clear table, room for an arrow, room for a join's mark.
const AIR = 17
const ARROW = 44
const JOIN = 76
// From a brace's outer edge to the first letter it holds, whatever its height, and past any mark hung there.
export const HANG = 26
// How far a pair on one row stands over and under its letters' middle, and how much more for each pair inside it.
const HUG = 14
const NEST = 5
// A word wider than this share of its row has what it holds under it, not beside it.
const LABEL = 0.46
export const TAB = 22
// The least a pair of braces is given to set its parts in.
const LEAST = 132

const pad = (piece: Piece): number => (piece.size * CLOSE) / 2
const holds = (piece: Piece): boolean => piece.holds.length + piece.lead.length > 0
const hung = (piece: Piece, side: 'before' | 'after'): number => piece[side] + (piece.paper.hang?.[side] ?? 0)
/** A slip across, from its paper's left edge to the end of the marks after its word. */
const across = (piece: Piece): number => Math.max(sheetOf(piece.paper).w, sheetOf(wordsOf(piece.paper).paper).w + hung(piece, 'after'))
/** The rows a slip's words take past their first, in whole units. */
const taller = (piece: Piece): number => Math.ceil(Math.max(0, wordsHeight(piece.paper) - piece.size * 2.06 - 1) / UNIT) * UNIT
/** The room a picture takes over the row its word is on, in whole units. */
const over = (piece: Piece): number => (piece.paper.print ? Math.ceil((piece.paper.h - wordsHeight(piece.paper) + 4) / UNIT) * UNIT : 0)
/** A piece, all it holds, and what it is joined to. */
const every = (piece: Piece): Piece[] => [
  ...(piece.id ? [piece] : []),
  ...[...piece.lead, ...piece.holds].flatMap(partsIn),
  ...(piece.next ? every(piece.next) : []),
]
const partsIn = (group: Group): Piece[] => group.parts.flatMap(every)
const groupsIn = (piece: Piece): Group[] => [
  ...[...piece.lead, ...piece.holds].flatMap(group => [group, ...group.parts.flatMap(groupsIn)]),
  ...(piece.next ? groupsIn(piece.next) : []),
]
const levels = (group: Group): number =>
  Math.max(0, ...group.parts.flatMap(part => [...part.lead, ...part.holds].map(inner => 1 + levels(inner))))
const gapIn = (group: Group): number => (group.flows ? ARROW : AIR)
/**
 * How far a pair's opener stands off its letters: past the widest mark any of
 * them hangs there. Pairs that share a stop share this too (`alike`).
 */
const hangIn = (group: Group, alike: readonly Group[] = [group]): number =>
  HANG + Math.max(0, ...[group, ...alike].flatMap(each => each.parts.map(part => hung(part, 'before'))))

/** How wide a piece is on one row, with what it holds beside it; Infinity when it will not go on one. */
function run(piece: Piece): number {
  if (piece.head || taller(piece)) return Infinity
  const inside = [...piece.lead, ...piece.holds].reduce((sum, group) => sum + TAB + runIn(group), 0)
  return across(piece) + inside + (piece.next ? JOIN + hung(piece.next, 'before') + run(piece.next) : 0)
}
function runIn(group: Group, hang = hangIn(group)): number {
  const { parts } = group
  if (!parts.length || (parts.length > 1 && parts.some(part => holds(part) || part.own || part.next))) return parts.length ? Infinity : 2 * HANG
  const within = parts.reduce((sum, part, at) => sum + run(part) + (at ? hung(part, 'before') + gapIn(group) : 0), 0)
  const natural = hang + HANG - pad(parts[0]) - pad(parts.at(-1)!) + within
  return natural > (group.measure ?? Infinity) ? Infinity : Math.max(natural, group.measure ?? 0)
}

/** How many columns a list is set in: as many as fit, or a few less when that leaves no short last row. */
export function columnsFor(count: number, most: number): number {
  if (most >= count) return count
  let best = most
  for (let cols = most; cols >= Math.max(2, most - 2); cols--) {
    const short = (cols - (count % cols)) % cols
    if (short < (best - (count % best)) % best) best = cols
  }
  return best
}

/** One line's word and all it holds, its first baseline at 0 and its letters from 0 across. `under`: what a word holds stands below it. */
function pageOf(subject: Piece, measure: number, under: boolean): Page {
  const at: Page['at'] = new Map()
  const boxes: Page['boxes'] = new Map()
  const lines: Page['lines'] = new Map()
  // The first and the last row each pair closes on.
  const rows = new Map<string, { first: number; last: number }>()

  /** Stand a slip on a baseline, its paper's left edge at `left`; what comes back is where its marks end. */
  const stand = (piece: Piece, left: number, base: number): number => {
    const sheet = sheetOf(piece.paper)
    if (piece.id) {
      at.set(piece.id, { x: left - sheet.x, y: base - (piece.paper.row ?? 0) - piece.size * 0.35 })
      lines.set(piece.id, base)
    }
    return left + across(piece)
  }

  const close = (group: Group, x: number, right: number, first: number, last: number): number => {
    const reach = HUG + NEST * levels(group)
    const middle = TEXT * 0.35
    const end = Math.max(right, x + (group.measure ?? 0))
    boxes.set(group.id, { x, y: first - middle - reach, width: end - x, height: last - first + 2 * reach })
    rows.set(group.id, { first, last })
    return end
  }

  /** Set a piece, and what it holds beside it, on one row. */
  const inRow = (piece: Piece, left: number, base: number): number => {
    let x = left
    for (const group of piece.lead) x = pairInRow(group, x, base) + TAB
    x = stand(piece, x, base)
    for (const group of piece.holds) x = pairInRow(group, x + TAB, base)
    return piece.next ? inRow(piece.next, x + JOIN + hung(piece.next, 'before'), base) : x
  }
  const pairInRow = (group: Group, x: number, base: number, hang = hangIn(group)): number => {
    let right = x + 2 * HANG
    group.parts.forEach((part, index) => {
      right = inRow(part, index ? right + gapIn(group) + hung(part, 'before') : x + hang - pad(part), base)
    })
    const last = group.parts.at(-1)
    return close(group, x, last ? right - pad(last) + HANG : right, base, base)
  }

  /** Set parts that hold nothing, from `edge`: on one row, in columns, or wrapped as a sentence is. */
  const setRun = (parts: Piece[], flows: boolean, edge: number, base: number, limit: number): { base: number; right: number } => {
    const gap = flows ? ARROW : AIR
    const width = (part: Piece): number => hung(part, 'before') + across(part)
    const rows: Piece[][] = [[]]
    const all = parts.reduce((sum, part, index) => sum + width(part) + (index ? gap : 0), 0)
    const widest = Math.max(...parts.map(width))
    const cols = Math.floor((limit - edge + pad(parts[0]) + gap) / (widest + gap))
    const even = widest <= 2.4 * [...parts].map(width).sort((a, b) => a - b)[parts.length >> 1]
    const inColumns = !flows && edge - pad(parts[0]) + all > limit && cols > 1 && even ? columnsFor(parts.length, cols) : 0
    let x = edge - pad(parts[0])
    for (const part of parts) {
      const row = rows.at(-1)!
      const full = inColumns ? row.length === inColumns : row.length > 0 && x + width(part) > limit
      if (full || (part.own && row.length)) rows.push([]);
      if (rows.at(-1) !== row) x = edge - pad(part)
      rows.at(-1)!.push(part)
      x += width(part) + gap
    }
    // One word alone at the end takes another down with it.
    const [before, last] = rows.slice(-2)
    if (!inColumns && last?.length === 1 && before.length > 2 && !last[0].own && width(before.at(-1)!) + gap + width(last[0]) <= limit - edge) last.unshift(before.pop()!)
    let y = base
    let right = edge
    rows.forEach((row, index) => {
      if (index) y += ROW
      let left = edge
      row.forEach((part, place) => {
        const from = place ? (inColumns ? edge - pad(part) + place * (widest + gap) : left + hung(part, 'before')) : edge - pad(part)
        const end = stand(part, from, y)
        right = Math.max(right, end - pad(part))
        left = end + gap
      })
      y += Math.max(...row.map(taller))
    })
    return { base: y, right }
  }

  /** Set what a pair holds, its first letters at `edge`. */
  const fill = (group: Group, edge: number, base: number, limit: number): { base: number; right: number } => {
    const within = group.measure ? Math.max(edge + LEAST, edge - hangIn(group) - HANG + group.measure) : limit
    if (!group.parts.some(part => holds(part) || part.next || part.head)) return setRun(group.parts, group.flows, edge, base, within)
    // The words that hold something share one stop for what they hold.
    const room = (within - edge) * LABEL
    const labels = group.parts.filter(holds).map(part => across(part) - pad(part)).filter(width => width <= room)
    const stop = under ? edge : edge + (labels.length ? Math.max(...labels) + TAB : HANG)
    const alike = group.parts.flatMap(part => part.holds.slice(0, 1))
    const hang = alike.length ? hangIn(alike[0], alike) : HANG
    const pitch = group.flows ? ROW + UNIT : ROW
    let y = base
    let right = edge
    let plain: Piece[] = []
    let isFirst = true
    let long = false
    const next = (): number => {
      if (!isFirst) y += long ? ROW + UNIT / 2 : pitch
      isFirst = false
      return y
    }
    const settle = (): void => {
      if (!plain.length) return
      const set = setRun(plain, group.flows, edge, next(), within)
      long = false
      y = set.base
      right = Math.max(right, set.right)
      plain = []
    }
    for (const part of group.parts) {
      if (!holds(part) && !part.next && !part.head) {
        plain.push(part)
        continue
      }
      settle()
      const from = next() + (part.head ? UNIT : 0)
      const set = entry(part, edge, from, within, stop, hang)
      long = set.base > from
      y = set.base
      right = Math.max(right, set.right)
    }
    settle()
    return { base: y, right }
  }

  /** A word that holds something, on `edge`, and what it holds at `stop`. */
  const entry = (piece: Piece, edge: number, base: number, limit: number, stop: number, hang: number): { base: number; right: number } => {
    let left = edge - pad(piece)
    for (const group of piece.lead) left = pairInRow(group, left, base) + TAB
    const end = stand(piece, left, base)
    // A stop too far along to set anything at comes back toward its word, and never past it.
    const near = limit - stop < LEAST ? Math.max(edge, Math.min(stop, limit - LEAST)) : stop
    const set = beside(piece.holds, end + TAB, base, limit, near, hang)
    if (!piece.next) return set
    const { next } = piece
    const x = set.right + JOIN + hung(next, 'before')
    if (set.base === base && x + run(next) <= limit) return { base, right: inRow(next, x, base) }
    const below = entry(next, edge, set.base + ROW, limit, stop, hang)
    return { base: below.base, right: Math.max(set.right, below.right) }
  }

  /** Set pairs one after another from a stop, each on the row while it fits, else on rows of its own. */
  const beside = (groups: Group[], after: number, base: number, limit: number, start: number, shared: number): { base: number; right: number } => {
    let y = base
    let right = after - TAB
    let x = after <= start ? start : null
    for (const group of groups) {
      const hang = x === null || x === start ? Math.max(shared, hangIn(group)) : hangIn(group)
      const wide = runIn(group, hang)
      if (x === null || (x > start && x + wide > limit)) {
        y += ROW
        x = start
      }
      if (x + wide <= limit) {
        x = pairInRow(group, x, y, hang)
        right = Math.max(right, x)
        x += TAB
        continue
      }
      const set = fill(group, x + hang, y, limit - HANG)
      right = Math.max(right, close(group, x, set.right + HANG, y, set.base))
      y = set.base
      x = null
    }
    return { base: y, right }
  }

  // The line's own word on the edge, and what it holds under it with its brace in the margin.
  const setRows = (groups: Group[], from: number, isLead: boolean): number => {
    let y = from
    let x: number | null = null
    for (const group of groups) {
      const wide = runIn(group)
      if (x !== null && x + wide <= measure + HANG) {
        x = pairInRow(group, x, y) + TAB
        continue
      }
      if (x !== null) y += ROW + UNIT / 2
      const hang = hangIn(group)
      if (wide <= measure + 2 * HANG) x = pairInRow(group, -hang, y) + TAB
      else {
        const set = fill(group, 0, y, measure)
        close(group, -hang, set.right + HANG, y, set.base)
        y = set.base
        x = Infinity
      }
    }
    return isLead ? y + ROW + UNIT * 1.5 : y
  }
  // What it holds is set apart from what applies to it, so a body has its rows to itself.
  const bands = (groups: Group[]): Group[][] => [groups.filter(group => group.pair === '{' || group.pair === '['), groups.filter(group => group.pair === '(' || group.pair === '<')].filter(each => each.length)
  const base = subject.lead.length ? setRows(subject.lead, 0, true) : 0
  if (subject.id) stand(subject, -pad(subject), base)
  let y = base + (subject.id ? taller(subject) : 0)
  bands(subject.holds).forEach((groups, index) => {
    y = setRows(groups, y + (index ? ROW + UNIT : subject.id ? 3 * UNIT + (groups.some(levels) ? UNIT / 2 : 0) : 0), false)
  })

  // The rows with pictures over them move down by the tallest of theirs, and
  // so does all that follows. A pair reaches up round the ones on its first row.
  const alone = { ...subject, next: undefined }
  const pieces = every(alone)
  const open = new Map<number, number>()
  for (const piece of pieces) if (over(piece)) open.set(lines.get(piece.id)!, Math.max(open.get(lines.get(piece.id)!) ?? 0, over(piece)))
  if (open.size) {
    const down = (base: number): number => [...open].reduce((sum, [row, room]) => (row <= base ? sum + room : sum), 0)
    for (const group of groupsIn(alone)) {
      const { first, last } = rows.get(group.id)!
      const box = boxes.get(group.id)!
      const inside = Math.max(0, ...partsIn(group).filter(part => lines.get(part.id) === first).map(over))
      boxes.set(group.id, { ...box, y: box.y + down(first) - inside, height: box.height + down(last) - down(first) + inside })
    }
    for (const { id } of pieces) {
      const base = lines.get(id)!
      const spot = at.get(id)!
      at.set(id, { x: spot.x, y: spot.y + down(base) })
      lines.set(id, base + down(base))
    }
  }

  const edges = [...boxes.values()]
  const from = (piece: Piece): Box => {
    const spot = at.get(piece.id)!
    const sheet = sheetOf(piece.paper)
    return { x: spot.x + sheet.x - hung(piece, 'before'), y: spot.y - piece.paper.h / 2, width: across(piece) + hung(piece, 'before'), height: piece.paper.h }
  }
  edges.push(...pieces.map(from))
  return { at, boxes, lines, box: around(edges) }
}

const around = (boxes: readonly Box[]): Box => {
  if (!boxes.length) return { x: 0, y: 0, width: 0, height: 0 }
  const x = Math.min(...boxes.map(box => box.x))
  const y = Math.min(...boxes.map(box => box.y))
  return { x, y, width: Math.max(...boxes.map(box => box.x + box.width)) - x, height: Math.max(...boxes.map(box => box.y + box.height)) - y }
}

/**
 * Set a line within `measure`. Joined lines (a & b) stand side by side with
 * their words on one baseline while there is room, else one under the other.
 */
export function typeset(piece: Piece, measure: number, under = false): Page {
  const sides: Piece[] = []
  for (let side: Piece | undefined = piece; side; side = side.next) sides.push(side)
  if (sides.length === 1) return pageOf(piece, measure, under)
  const most = measure * 1.35
  let pages = sides.map(side => pageOf(side, Math.max(LEAST, (most - JOIN * (sides.length - 1)) / sides.length), under))
  const level = pages.reduce((sum, page) => sum + page.box.width, JOIN * (sides.length - 1)) <= most
  if (!level) pages = sides.map(side => pageOf(side, measure, under))
  const whole: Page = { at: new Map(), boxes: new Map(), lines: new Map(), box: { x: 0, y: 0, width: 0, height: 0 } }
  const drawn: Box[] = []
  const title = (page: Page, index: number): number => page.lines.get(sides[index].id) ?? 0
  const lowest = Math.max(...pages.map(title))
  let x = 0
  let y = 0
  pages.forEach((page, index) => {
    const dx = level ? x - (index ? page.box.x : 0) : 0
    const dy = level ? lowest - title(page, index) : index ? Math.ceil((y - page.box.y) / UNIT) * UNIT : 0
    page.at.forEach((spot, id) => whole.at.set(id, { x: spot.x + dx, y: spot.y + dy }))
    page.lines.forEach((base, id) => whole.lines.set(id, base + dy))
    page.boxes.forEach((box, id) => whole.boxes.set(id, { ...box, x: box.x + dx, y: box.y + dy }))
    const box = { ...page.box, x: page.box.x + dx, y: page.box.y + dy }
    drawn.push(box)
    x = box.x + box.width + JOIN
    y = box.y + box.height + ROW
  })
  whole.box = around(drawn)
  return whole
}

/** How a line is set: how wide, and whether what a word holds stands under it. */
export interface Setting { across: number; under: boolean }

/**
 * The setting for a stage. A narrower page stands larger, so the measure is the
 * widest one whose type is not noticeably smaller for it, up to `largest`. A
 * phrase wraps to its measure, so the line is asked for at each (`pieceFor`).
 */
export function settingFor(pieceFor: (measure: number) => Piece, measure: number, stage: { w: number; h: number }, largest = 1.3): Setting {
  let best: (Setting & { scale: number }) | null = null
  for (const under of [false, true]) {
    for (const share of [1, 0.84, 0.7, 0.58, 0.48]) {
      const across = Math.max(LEAST, measure * share)
      const { box } = typeset(pieceFor(across), across, under)
      const scale = Math.min(largest, stage.w / box.width, stage.h / box.height)
      if (!best || scale > best.scale * 1.12) best = { across, under, scale }
    }
  }
  return { across: best!.across, under: best!.under }
}
