// What a line is laid on. A table brings its ground, its ink and its light with
// it (aspects/tables.scss), and the words an image prompt says it in, so a
// prompt describes the table the line is on. The grounds are the creator's own
// renders (images/tables.spw).
export const TABLES = ['plaster', 'stage', 'threads', 'shell', 'husk'] as const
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
  plaster: { says: 'Dark green plaster under one lamp', ground: 'dark green plaster table under one lamp', tones: '#101917 to #2a4038', ink: 'cream-ink' },
  stage: { says: 'A painted stage, teal into indigo', ground: 'worn painted stage floor in teal running into indigo, gouache over plaster', tones: '#0d2525 to #1d2b38', ink: 'cream-ink' },
  threads: { says: 'Quiet violet crossed by fine fungus threads', ground: 'quiet dark violet ground crossed by very fine pale fungus threads', tones: '#2b2036 to #4a3650', ink: 'cream-ink' },
  shell: { says: 'Pale lime plaster with flecks of shell', ground: 'pale lime plaster table with tiny flecks of crushed shell in even daylight', tones: '#dcd2c2 to #f0e9db', ink: 'umber-ink' },
  husk: { says: 'Corn husks lit from behind', ground: 'overlapping corn husks lit from behind, long parallel veins in cream and pale green', tones: '#dfc79a to #f3ecd6', ink: 'umber-ink' },
}

/** The canvas as a material: the table, and what a line is on it. */
export function canvasMaterial(table: Table = 'plaster'): string {
  const { ground, tones, ink } = TABLE_WORDS[table]
  return `${ground} (${tones}), words on thin see-through film, the main word on a cut cream paper slip (#f4ecd9) with a short flat shadow, a small typeset mark beside each word, large ${ink} braces, fine drawn ties`
}
