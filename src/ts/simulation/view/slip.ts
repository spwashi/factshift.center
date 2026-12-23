// How a line is drawn. A word is written on a slip as wide as its letters; each
// mark written on it stands against the slip's edge, in the order the line has
// them, so the row reads as the line does. A loose word is a slip of its own,
// and a word given a picture is a print of it (picture.ts). What says nothing
// yet (a numbered node, a brace read as a particle) stays a disc with its name
// under it.
//
// Shared: the layout makes room for the same paper the renderer draws, and the
// lines between words stop at its edge.
import { CHAR, charsOf, type Cut } from './faces.ts'
import { figureOf } from './marks.ts'

export type Look = 'slip' | 'tab' | 'disc'

export interface Paper {
  w: number
  h: number
  /** Where its first row of words stands above its middle (0, or less). */
  row?: number
  /** How much of its width is not paper: the marks its name begins or ends with, hung past either edge. */
  hang?: Sides
  /** The picture on it, from its middle (view/picture.ts). */
  print?: { x: number; y: number; w: number; h: number }
  /** Where its words stand when a picture has the rest of it: their middle from its own, and the slip they would have. */
  words?: { x: number; y: number; paper: Paper }
}

/** Two widths, either side of a word. */
export interface Sides {
  before: number
  after: number
}

export interface Spot {
  x: number
  y: number
}

/** A stretch of a title in one ink. A mark's ink is the language's own, so one said by its name keeps the mark it names. */
export interface Run {
  text: string
  tone?: 'mark' | 'mode' | 'lead'
  mark?: string
  /** Its size, in ems of the title's. */
  em?: number
}

/** The parts of a node that decide how it is drawn. */
export interface Drawn {
  name?: unknown
  kind?: unknown
  form?: unknown
  caption?: unknown
  frame?: unknown
  braceRoot?: unknown
  image?: { href?: string | null }
  r?: number
}

// A line to the next, in ems.
export const LEAD = 1.2
// The three ways to show a mark (modes/spw/reading.ts keeps the choice). As a
// letter it is the mark as written, hung beside its word on the same line, as a
// quotation mark hangs in a margin. As a figure it is the mark's engraved
// drawing with its letter, on a tab of its own color. In words it is the mark's
// plain name, small, for reading without signs at all.
export const MARK_LOOKS = ['letters', 'figures', 'words'] as const
export type MarkLook = (typeof MARK_LOOKS)[number]
let marks: MarkLook = 'letters'
export const markLook = (): MarkLook => marks
export const setMarkLook = (next: MarkLook): MarkLook => (marks = next)
// A mark's name beside its word, and how far a hung mark stands off it, in ems of the word.
const NAMED = 0.72
const OFF: Record<MarkLook, number> = { letters: 0.14, figures: 0, words: 0.5 }

/** A mark as it is set beside a word: what it says, how large, and the room it takes, in ems of the word's type. */
export function setMark(sigil: string): { text: string; em: number; w: number } {
  const named = marks === 'words' ? figureOf(sigil)?.name : undefined
  const em = named ? NAMED : 1
  const text = named ?? sigil
  return { text, em, w: text.length * CHAR * em + OFF[marks] }
}

/** The marks a list wears before its bracket (#[teal, jade]), as its region's title has them (line-anatomy.ts), the size they are set in, and the room they take. */
export const marksBefore = (title: string): string => /^([~?!*.^#@&=%$]+)\[ \]/.exec(title)?.[1] ?? ''
export const LIST_MARK = 17
export const roomBefore = (title: string): number => {
  const before = [...marksBefore(title)]
  return before.length && 4 + before.reduce((sum, mark) => sum + setMark(mark).w * LIST_MARK, 0)
}

// Paper above and below a title together, and beside it together, in ems.
const TALL = 0.86
const WIDE = 1.5
/** On a page of type (typeset.ts) a slip is cut close to its word, so a mark hangs by the letter. */
export const CLOSE = 0.7
let cut = WIDE
/** How close every slip is cut to its word. */
export const slipCut = (): number => cut
export const cutClose = (close: boolean): void => void (cut = close ? CLOSE : WIDE)

const ROLE = /^(?:anatomy|reading) \+ (word|part|scene|concept|charge|literal|before|after)(?: \+|$)/
const MARK = /^[~?!*.^#@&=%$]$/

/** The slot a node has in its line, or '' for one no line holds. */
export const roleOf = (kind: unknown): string => ROLE.exec(String(kind ?? ''))?.[1] ?? ''

/** A word on the table that no line holds. A node known only by its number (node:3) or a mark is not one, nor a point with no size. */
export const isLooseWord = (node: Drawn): boolean =>
  !node.kind && node.r !== 0 && /[\p{L}\p{N}]/u.test(String(node.name ?? '')) && !/^\S*:\d+$/.test(String(node.name))

/** A line's own word, and not one inside its body. */
export const isSubject = (node: { kind?: unknown; id?: unknown }): boolean =>
  roleOf(node.kind) === 'word' && !/:part\d/.test(String(node.id ?? ''))

/** The name of a word a line leaves out. */
const NOTHING = '·'

export function lookOf(node: Drawn): Look {
  const role = roleOf(node.kind)
  // A picture no line holds is a print, with a word or without one.
  if (!role) return isLooseWord(node) || node.image?.href ? 'slip' : 'disc'
  if (role === 'before' || role === 'after') return MARK.test(String(node.name ?? '')) ? 'tab' : 'disc'
  // A body with no word to its name hangs from a dot: there is nothing to write. A mode with no word is written ([care]).
  if (node.braceRoot || (node.name === NOTHING && !node.frame)) return 'disc'
  // A mark alone, saying nothing else, is its own figure, or else a word like any other.
  if (marks === 'figures' && role === 'word' && MARK.test(String(node.name ?? '')) && !node.caption && !node.frame) return 'tab'
  return node.form === 'mode' || node.form === 'particle' ? 'disc' : 'slip'
}

/**
 * The paper a title needs. The type keeps its size, so a node grown by a hand
 * (a larger `r`) is given more paper around the same words, never louder ones.
 */
export function paperOf(chars: number, lines: number, size: number, r = 0, wide = cut): Paper {
  const least = lines * size * LEAD + size * TALL
  const h = Math.max(least, r * 1.2)
  return { w: Math.round(chars * size * CHAR + size * wide + (h - least)), h: Math.round(h), row: lines > 1 ? -((lines - 1) * size * LEAD) / 2 : 0 }
}

/** The part of a slip that is paper, from its middle: all of it but the marks that hang off it. */
export const sheetOf = ({ w, hang = NONE }: Paper): { x: number; w: number } => ({ x: hang.before - w / 2, w: w - hang.before - hang.after })

/** A mark's tab beside a word set at `size`: as tall as the slip it stands against, as wide as what it shows. */
export const tabOf = (h: number, sigil = '', size = h / 2): Paper => ({ w: Math.round(marks === 'figures' ? h * 1.2 : setMark(sigil).w * size), h })

const NONE: Sides = { before: 0, after: 0 }

/** How far from its word's heart a tab sits: against the slip's edge, or past the tabs that stand nearer, `within` wide. */
export const tabSeat = (edge: 'before' | 'after', within: number, slip: Paper, tab: Paper): number =>
  (edge === 'before' ? -1 : 1) * (slip.w / 2 + within + tab.w / 2)

/**
 * Where a line drawn from a slip's heart toward a point comes out from under
 * it, `gap` past the edge. A slip wearing tabs is longer on the side they are.
 */
export function edgeOf(heart: Spot, toward: Spot, paper: Paper, gap = 0, tabs: Sides = NONE): Spot {
  const dx = toward.x - heart.x
  const dy = toward.y - heart.y
  const length = Math.hypot(dx, dy)
  if (!length) return heart
  const side = paper.w / 2 + (dx < 0 ? tabs.before : tabs.after)
  const across = dx ? side / Math.abs(dx) : Infinity
  const down = dy ? paper.h / 2 / Math.abs(dy) : Infinity
  const at = Math.min(1, Math.min(across, down) + gap / length)
  return { x: heart.x + dx * at, y: heart.y + dy * at }
}

/** A name with the marks at either end set apart (~#anchor, count?). A phrase, and a run of marks alone, is one stretch. */
export function runsOf(name: string): Run[] {
  const found = /\s/.test(name) ? null : /^([~?!*.^#@&=%$]*)(.*?)([~?!*^#@&%$]*)$/u.exec(name)
  if (!found?.[2]) return [{ text: name }]
  return [...markRuns(found[1]), { text: found[2] }, ...markRuns(found[3])]
}

/** Marks one after another, each in its own ink. */
export const markRuns = (sigils: string): Run[] => [...sigils].map(mark => {
  const { text, em } = setMark(mark)
  return text === mark ? { text, tone: 'mark' } : { text, tone: 'mark', mark, em }
})

/**
 * How far the marks at either end of a row hang off its slip, in ems. A figure
 * is printed on the paper, and marks with no word between them are the word.
 */
export function hangOf(row: readonly Run[]): Sides {
  const inner = row.map((run, at) => (run.tone === 'mark' ? -1 : at)).filter(at => at >= 0)
  if (marks === 'figures' || !inner.length) return NONE
  const room = (runs: readonly Run[]) => runs.reduce((sum, run) => sum + setMark(run.mark ?? run.text).w, 0)
  return { before: room(row.slice(0, inner[0])), after: room(row.slice(inner.at(-1)! + 1)) }
}

/** A word and its [mode]: one row while they fit in `most` characters, else the mode on the row below. */
export function wordRows(name: string, mode: string, most = 24): Run[][] {
  if (!mode) return [[{ text: name }]]
  const label: Run = { text: mode, tone: 'mode' }
  if (name === NOTHING) return [[label]]
  return name.length + mode.length <= most ? [[{ text: name }, label]] : [[{ text: name }], [label]]
}

// A mark and a mode are the language's own, whatever the words are set in, and a field's name is set as a title.
const RUN_CUTS: Partial<Record<NonNullable<Run['tone']>, Cut>> = { mark: 'mono', mode: 'mono', lead: 'title' }

/** The widest row, in characters, with the room its marks keep. `cut` is what its words are set in. */
export const widestRow = (rows: readonly Run[][], cut: Cut = 'text'): number =>
  Math.max(0, ...rows.map(row => {
    const hang = hangOf(row)
    const letters = row.reduce((sum, run) => sum + (run.tone === 'mark' && (hang.before || hang.after) ? 0 : charsOf(run.text, (run.tone && RUN_CUTS[run.tone]) ?? cut) * (run.em ?? 1)), 0)
    return letters + (hang.before + hang.after) / CHAR
  }))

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
 * smallest that fits in `room`, a little wider than tall; null when none does,
 * or when there is nothing to seat.
 */
export function ringSeats(count: number, w: number, h: number, room: number): Spot[] | null {
  if (count < 1 || !Number.isFinite(w)) return null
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
