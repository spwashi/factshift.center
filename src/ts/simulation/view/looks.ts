// A look, said in words: husk.mat.book.typeset. It is what a line is laid on,
// the canvas's edge, and how the words are set, and none of what the line says.
// Every word belongs to one choice alone, so a look can be said in any order,
// and a choice it does not name stays as it was. The first word of each choice
// is the one a new visitor gets.
import { PATCHWORK_LOOKS } from './cloth.ts'
import { LINE_LOOKS } from './rake.ts'
import { FACES } from './faces.ts'
import { MARK_LOOKS } from './slip.ts'
import { TABLES, TABLE_WORDS } from './tables.ts'

export const FRAME_LOOKS = ['mat', 'box', 'open'] as const
export type FrameLook = typeof FRAME_LOOKS[number]
export const SLIP_LOOKS = ['disc', 'veil', 'film', 'paper', 'glass', 'fiber'] as const
export type SlipLook = typeof SLIP_LOOKS[number]

export const LOOK_CHOICES = {
  table: TABLES,
  frame: FRAME_LOOKS,
  patchwork: PATCHWORK_LOOKS,
  lines: LINE_LOOKS,
  edges: ['ink', 'brass', 'stitch'],
  type: FACES,
  layout: ['auto', 'typeset', 'stack', 'row', 'compact'],
  slips: SLIP_LOOKS,
  marks: MARK_LOOKS,
} as const
export type LookChoice = keyof typeof LOOK_CHOICES
export type Look = { [K in LookChoice]: typeof LOOK_CHOICES[K][number] }

/** What each word does, for whoever asks. */
export const LOOK_SAYS: { readonly [K in LookChoice]: Readonly<Record<Look[K], string>> } = {
  table: Object.fromEntries(TABLES.map(table => [table, TABLE_WORDS[table].says])) as Record<Look['table'], string>,
  frame: {
    open: 'The canvas runs to the edge of the window',
    box: 'A wall around the canvas, and everything stays inside it',
    mat: 'A border over the canvas, with what has left the line behind it',
  },
  patchwork: {
    none: 'The line lies on the table itself',
    print: 'Every word on a patch of cloth, and one cloth for each pair of braces',
    plain: 'The same patches in the color each cloth has from far off',
    pattern: 'The same patches on paper, each saying what it is cut from, and by which rule',
  },
  edges: {
    ink: 'Use the color of each relation',
    brass: 'Light the connections like brass wire',
    stitch: 'Sew the solid connections in short stitches',
  },
  lines: {
    smooth: 'Nothing is drawn on the table',
    raked: 'Lines raked around the words, and every mark bends them its own way',
  },
  type: {
    mono: 'Every word in the face the language is written in',
    book: 'Words as a page sets them, a scene or a concept in italic, and marks still in mono',
  },
  layout: {
    auto: 'Adapt column width and compound stacking to viewport and expression shape',
    typeset: 'Set the line as a page of type: words share edges and baselines, and marks hang in the margin',
    stack: 'Stack joined expressions vertically',
    row: 'Keep joined expressions side by side',
    compact: 'Tighter radii and band gaps',
  },
  slips: {
    disc: 'Round translucent optical lenses whose clarity follows each mark',
    veil: 'Quiet word labels at rest so brace contours and ties lead; full ink on focus',
    film: 'The table shows through a word, less the more it weighs',
    paper: 'Every word on solid paper',
    glass: 'Round teal glass nodes with captions at their lower rims',
    fiber: 'Charcoal fiber under each word',
  },
  marks: {
    letters: 'Each mark as its character, beside its word',
    figures: 'Each mark as its drawing, on a tab',
    words: 'Each mark by its plain name',
  },
}

const CHOICES = Object.keys(LOOK_CHOICES) as LookChoice[]
const ofWord = new Map(CHOICES.flatMap(choice => LOOK_CHOICES[choice].map(word => [word as string, choice] as const)))

/** The choices a look names. A word it does not know is passed over. */
export function readLook(said: string): Partial<Look> {
  const look: Record<string, string> = {}
  for (const word of said.toLowerCase().split(/[^a-z]+/)) {
    const choice = ofWord.get(word)
    if (choice) look[choice] = word
  }
  return look as Partial<Look>
}

/** A look in as few words as say it: its table, then what else a new visitor would not get. */
export const sayLook = (look: Look): string =>
  CHOICES.filter(choice => choice === 'table' || look[choice] !== LOOK_CHOICES[choice][0]).map(choice => look[choice]).join('.')

/** An address that draws what it did, in this look. */
export function inLook(href: string, look: Look): string {
  const url = new URL(href)
  url.searchParams.set('look', sayLook(look))
  return url.href
}
