// What a line is laid on. `bench` is the default neutral-grey optical stage
// inside Factshift's oxblood bezel (pure CSS, zero wallpaper). The six
// photographic tables (`PHOTO_TABLES`) stay available as opt-in surfaces
// (aspects/tables.scss, images/tables.spw).
export const PHOTO_TABLES = ['plaster', 'stage', 'threads', 'shell', 'husk', 'focus'] as const
export type PhotoTable = typeof PHOTO_TABLES[number]
export const TABLES = ['bench', ...PHOTO_TABLES] as const
export type Table = typeof TABLES[number]

/** The tables of day: pale, with dark ink (aspects/tables.scss names the same ones). */
export const PALE: readonly Table[] = ['shell', 'husk']
export const isPale = (table: Table): boolean => PALE.includes(table)

export interface TableWords {
  /** What a reader is told it is. */
  says: string
  /** What a prompt calls it, and the span of its colors. */
  ground: string
  tones: string
  /** The color its braces and its words in the open are drawn in. */
  ink: string
}

export const TABLE_WORDS: Readonly<Record<Table, TableWords>> = {
  bench: { says: 'Neutral grey optical bench in an oxblood frame', ground: 'calm neutral middle-grey optical bench framed by a deep oxblood bezel with a fine warm wheat hairline', tones: '#46494e to #6f7379', ink: 'ivory-ink' },
  plaster: { says: 'Dark green plaster under one lamp', ground: 'dark green plaster table under one lamp', tones: '#101917 to #2a4038', ink: 'cream-ink' },
  stage: { says: 'A painted stage, teal into indigo', ground: 'worn painted stage floor in teal running into indigo, gouache over plaster', tones: '#0d2525 to #1d2b38', ink: 'cream-ink' },
  threads: { says: 'Quiet violet crossed by fine fungus threads', ground: 'quiet dark violet ground crossed by very fine pale fungus threads', tones: '#2b2036 to #4a3650', ink: 'cream-ink' },
  shell: { says: 'Pale lime plaster with flecks of shell', ground: 'pale lime plaster table with tiny flecks of crushed shell in even daylight', tones: '#dcd2c2 to #f0e9db', ink: 'umber-ink' },
  focus: { says: 'A thread of brass on charcoal', ground: 'a quiet charcoal surface crossed by one fine brass thread and a small teal bead', tones: '#24211f to #55514d', ink: 'cream-ink' },
  husk: { says: 'Corn husks lit from behind', ground: 'overlapping corn husks lit from behind, long parallel veins in cream and pale green', tones: '#dfc79a to #f3ecd6', ink: 'umber-ink' },
}

/** What is between the table and the line: a cloth (cloth.ts), and lines raked on the table or sewn through the cloth (rake.ts). */
export interface Under {
  patchwork?: string
  lines?: string
  slips?: string
  edges?: string
  frame?: string
}
const CLOTH_SAID: Readonly<Record<string, string>> = {
  print: 'a hand-sewn patchwork quilt in small muted prints under the words',
  plain: 'a hand-sewn quilt of plain cloth patches under the words',
  pattern: 'a paper sewing pattern under the words, its seams in fine drawn lines',
}
function underSaid({ patchwork = '', lines = '' }: Under): string {
  const cloth = CLOTH_SAID[patchwork]
  const raked = lines === 'raked' && (cloth ? 'quilting lines pressed through it that part around every word' : 'raked in fine even lines that part around every word as gravel does around stones')
  return [cloth, raked].filter(Boolean).map(said => `${said}, `).join('')
}

/** The canvas as a material: the ground, what is laid on it, and what a line is there. */
export function canvasMaterial(table: Table = 'bench', under: Under = {}): string {
  const { ground, tones, ink } = TABLE_WORDS[table]
  const nodes = under.slips === 'glass' ? 'round teal glass beads with gold rims, each word set at the lower rim of a bead'
    : under.slips === 'fiber' ? 'words on charcoal fiber with fine ivory lettering'
    : under.slips === 'paper' ? 'words on solid cream paper'
    : under.slips === 'film' ? 'words on thin see-through film, the main word on a cut cream paper slip (#f4ecd9) with a short flat shadow'
    : under.slips === 'veil' ? 'round translucent optical lenses whose word labels step back into a quiet veil so brace contours and ties lead'
    : 'round translucent optical lenses with crisp refractive rims and legible ivory captions'
  const edges = under.edges === 'brass' ? 'lit brass wires' : under.edges === 'stitch' ? 'short stitched connections' : 'fine drawn ties'
  const frame = under.frame === 'mat' ? ', a fitted mat around the scene' : under.frame === 'box' ? ', an inset boundary wall' : ''
  return `${ground} (${tones}), ${underSaid(under)}${nodes}, a small typeset mark beside each word, large ${ink} braces, ${edges}${frame}`
}
