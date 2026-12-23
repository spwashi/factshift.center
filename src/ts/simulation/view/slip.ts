// How a line is drawn. A word is written on a slip of paper as wide as its
// letters; each mark written on it is a tab on the slip's edge, in the order the
// line has them, so the row reads as the line does. What is not a line's (a
// loose node, a picture, a brace read as a particle) stays a disc with its name
// under it.
//
// Pure, and shared: the layout makes room for the same paper the renderer
// draws, and the lines between words stop at its edge.

export type Look = 'slip' | 'tab' | 'disc'

export interface Paper {
  w: number
  h: number
}

export interface Spot {
  x: number
  y: number
}

/** A stretch of a title in one ink. A mark names itself, so its ink can be the language's own. */
export interface Run {
  text: string
  tone?: 'mark' | 'mode' | 'lead'
}

/** The parts of a node that decide how it is drawn. */
export interface Drawn {
  name?: unknown
  kind?: unknown
  form?: unknown
  caption?: unknown
  frame?: unknown
  braceRoot?: unknown
}

// A monospace character, and a line to the next, in ems.
export const CHAR = 0.6
export const LEAD = 1.2
// Paper above and below a title together, and beside it together, in ems.
const TALL = 0.86
const WIDE = 1.5

const ROLE = /^(?:anatomy|reading) \+ (word|part|scene|concept|charge|literal|before|after)(?: \+|$)/
const MARK = /^[~?!*.^#@&=%$]$/

/** The slot a node has in its line, or '' for one no line holds. */
export const roleOf = (kind: unknown): string => ROLE.exec(String(kind ?? ''))?.[1] ?? ''

export function lookOf(node: Drawn): Look {
  const role = roleOf(node.kind)
  if (!role) return 'disc'
  if (role === 'before' || role === 'after') return MARK.test(String(node.name ?? '')) ? 'tab' : 'disc'
  // A body with no word to its name hangs from a dot: there is nothing to write.
  if (node.braceRoot || node.name === '·') return 'disc'
  // A mark alone, saying nothing else, is its own tab.
  if (role === 'word' && MARK.test(String(node.name ?? '')) && !node.caption && !node.frame) return 'tab'
  return node.form === 'mode' || node.form === 'particle' ? 'disc' : 'slip'
}

/**
 * The paper a title needs. The type keeps its size, so a node grown by a hand
 * (a larger `r`) is given more paper around the same words, never louder ones.
 */
export function paperOf(chars: number, lines: number, size: number, r = 0): Paper {
  const least = lines * size * LEAD + size * TALL
  const h = Math.max(least, r * 1.2)
  return { w: Math.round(chars * size * CHAR + size * WIDE + (h - least)), h: Math.round(h) }
}

/** A mark's tab: as tall as the slip it stands on, with room for its figure beside its sigil. */
export const tabOf = (h: number): Paper => ({ w: Math.round(h * 1.2), h })

/** How many tabs a word wears on either side. */
export interface Worn {
  before: number
  after: number
}
const NONE: Worn = { before: 0, after: 0 }

/** How far from its word's heart a tab sits: against the slip's edge, the mark nearest the word first. */
export const tabSeat = (edge: 'before' | 'after', index: number, slip: Paper, tab: Paper): number =>
  (edge === 'before' ? -1 : 1) * (slip.w / 2 + tab.w * (index + 0.5))

/**
 * Where a line drawn from a slip's heart toward a point comes out from under
 * it, `gap` past the edge. A slip wearing tabs is longer on the side they are.
 */
export function edgeOf(heart: Spot, toward: Spot, paper: Paper, gap = 0, tabs: Worn = NONE): Spot {
  const dx = toward.x - heart.x
  const dy = toward.y - heart.y
  const length = Math.hypot(dx, dy)
  if (!length) return heart
  const side = paper.w / 2 + (dx < 0 ? tabs.before : tabs.after) * tabOf(paper.h).w
  const across = dx ? side / Math.abs(dx) : Infinity
  const down = dy ? paper.h / 2 / Math.abs(dy) : Infinity
  const at = Math.min(1, Math.min(across, down) + gap / length)
  return { x: heart.x + dx * at, y: heart.y + dy * at }
}

/** A name with the marks at either end set apart (~#anchor, count?). A phrase, and a run of marks alone, is one stretch. */
export function runsOf(name: string): Run[] {
  const found = /\s/.test(name) ? null : /^([~?!*.^#@&=%$]*)(.*?)([~?!*^#@&%$]*)$/u.exec(name)
  if (!found?.[2]) return [{ text: name }]
  const marks = (text: string): Run[] => [...text].map(mark => ({ text: mark, tone: 'mark' }))
  return [...marks(found[1]), { text: found[2] }, ...marks(found[3])]
}

/** A word and its [mode]: one row while they fit in `most` characters, else the mode on the row below. */
export function wordRows(name: string, mode: string, most = 24): Run[][] {
  if (!mode) return [[{ text: name }]]
  const label: Run = { text: mode, tone: 'mode' }
  return name.length + mode.length <= most ? [[{ text: name }, label]] : [[{ text: name }], [label]]
}

/** The widest row, in characters. */
export const widestRow = (rows: readonly Run[][]): number =>
  Math.max(0, ...rows.map(row => row.reduce((sum, run) => sum + run.text.length, 0)))

/**
 * How tall an oval `rx` across must stand so no two of the slips on it touch,
 * each a cell `w` by `h`. Two at one height that cannot pass each other never do.
 */
export function ringRise(angles: readonly number[], rx: number, w: number, h: number): number {
  let ry = 0
  angles.forEach((a, i) => {
    for (const b of angles.slice(0, i)) {
      if (Math.abs(Math.cos(a) - Math.cos(b)) * rx >= w - 0.5) continue
      const apart = Math.abs(Math.sin(a) - Math.sin(b))
      ry = Math.max(ry, apart > 1e-6 ? h / apart : Infinity)
    }
  })
  return ry
}

/**
 * Seats for parts held in common (a, b, c), about 0,0: an oval read clockwise
 * from its upper left, or from its top when two cannot share the top. It is the
 * smallest that fits in `room`, a little wider than tall; null when none does.
 */
export function ringSeats(count: number, w: number, h: number, room: number): Spot[] | null {
  const turn = (2 * Math.PI) / count
  let best: { cost: number; seats: Spot[] } | null = null
  for (const start of [-Math.PI / 2 - turn / 2, -Math.PI / 2]) {
    const angles = Array.from({ length: count }, (_, index) => start + turn * index)
    for (let rx = w / 2; rx <= Math.max(w / 2, (room - w) / 2); rx += 4) {
      const ry = ringRise(angles, rx, w, h)
      const cost = Math.max((2 * rx + w) / 1.7, 2 * ry + h)
      if (cost >= (best?.cost ?? Infinity)) continue
      best = { cost, seats: angles.map(angle => ({ x: rx * Math.cos(angle), y: ry * Math.sin(angle) })) }
    }
  }
  return best && best.seats.every(seat => Math.abs(seat.x) + w / 2 <= room / 2 + 0.5) ? best.seats : null
}
