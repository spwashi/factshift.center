// A picture given to a word is a print: all of the picture, with the word under
// it as its caption. The slip grows to hold both, so whatever reads a slip (the
// layout, the lines between, a hand) reads a print and need not know it.
import { CHAR } from './faces.ts'
import { CLOSE, LEAD, sheetOf, type Paper } from './slip.ts'

export interface Picture {
  href?: string | null
  /** Its width over its height. */
  ratio?: number
  /** How tall it is drawn, once a hand has sized it. */
  side?: number
}

const DATA = /^data:image\/(?:png|jpe?g|webp|gif|avif|svg\+xml);/i
const RELATIVE = /^(?:\/(?!\/)|\.{1,2}\/)/

/** Whether a picture may be drawn from here: the browser's own data, or a path on this site. Never another host. */
export function isSafeLocalImageHref(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const href = value.trim()
  return DATA.test(href) || href.startsWith('blob:') || RELATIVE.test(href)
}

/** The picture a node has, if it is one that can be drawn. */
export const pictureOf = (node: { image?: Picture }): (Picture & { href: string }) | undefined =>
  isSafeLocalImageHref(node.image?.href) ? { ...node.image, href: node.image.href.trim() } : undefined

const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value))
/** The least and the most a hand can size one to. */
export const SIDES = [44, 420] as const
/** How tall a print is by itself: a line's own word is given a larger one than a part of it. */
export const sideFor = (r = 16): number => clamp(Math.round(52 + 2.6 * r), 72, 240)
// Pictures on a row share a height, so they read as a row. One wider than this is given less of it.
const WIDEST = 1.5
// And one longer than this either way is cropped to it.
const LONGEST = 3

export function printSize(picture: Picture, r?: number): { w: number; h: number } {
  const ratio = clamp(picture.ratio || 1, 1 / LONGEST, LONGEST)
  const side = clamp(picture.side ?? sideFor(r), ...SIDES)
  const h = Math.round(Math.min(side, (WIDEST * side) / ratio))
  return { w: Math.round(h * ratio), h }
}

/** What is written on a slip, and where its middle stands from the slip's: the slip itself, or a print's caption. */
export const wordsOf = (paper: Paper): { x: number; y: number; paper: Paper } => paper.words ?? { x: 0, y: 0, paper }

const MARGIN = 6
/**
 * A print, from the slip its words take (`words`, or null when it says none).
 * On the table its caption stands under its middle; on a page of type (`flush`)
 * on the edge every other word is on, with its marks hung past it.
 */
export function printOf(picture: Picture, words: Paper | null, size: number, r?: number, flush = false): Paper {
  const { w, h } = printSize(picture, r)
  const margin = flush ? (size * CLOSE) / 2 : MARGIN
  const hang = flush ? words?.hang : undefined
  const across = Math.max(w + 2 * margin, words ? (flush ? sheetOf(words).w : words.w) : 0)
  const whole = { w: Math.round(across + (hang?.before ?? 0) + (hang?.after ?? 0)), h: Math.round(margin + h + (words?.h ?? margin)) }
  const left = (hang?.before ?? 0) - whole.w / 2
  const print = { x: flush ? left + margin : -w / 2, y: margin - whole.h / 2, w, h }
  if (!words) return { ...whole, print, row: whole.h / 2 - margin - size * 0.35 }
  const at = { x: flush ? (words.w - whole.w) / 2 : 0, y: (whole.h - words.h) / 2, paper: words }
  return { ...whole, print, words: at, row: at.y + (words.row ?? 0), ...(hang ? { hang } : {}) }
}

/** How far a print's middle stands above the line its words are on, so a row of words and prints is level at the words. */
export const liftOf = (paper: Paper): number => (paper.print ? paper.words?.y ?? 0 : 0)

/** How tall a slip's own words are, as a mark beside them must be. */
export const wordsHeight = (paper: Paper): number => wordsOf(paper).paper.h

/** Whether a caption is one word tall: a print is not a slip of many rows, however tall it is. */
export const isOneRow = (paper: Paper, size: number): boolean => wordsHeight(paper) <= size * (LEAD + CHAR + 0.4)
