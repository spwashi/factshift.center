// Two expressions meet and may react into one (glyph-physics.spw, read as
// chemistry). Each reactant is read by the vendored reader: its marks take
// their classes from the reader's glyph table, an open bound carries +1 and
// a close -1, and a loose mark at an edge is an open hand. A reaction happens
// only where a hand meets the other expression, or an open bound meets a
// close; nothing acts after a particle (operator-physics.ts). The product is
// written as the two read together, and the reader's verdict on it is its
// stability: read is stable, ambiguous (two roots) is a resonance, and an
// incomplete product does not form. The balance says what the product kept:
// a doubled act stays two acts, charges cancel, and a word and a dot the
// lexer fuses into one word (a + .b gives a.b) are the one place the count
// is not conserved.
//   A key's colon (role:) is an open hand waiting for its value: role: and
// developer give role: developer, written with the space every reader wants.
// A key filled inside a bound still open stays an ion: spwashi[29, role: and
// developer give spwashi[29, role: developer, still waiting for its ].
import { glyphsOfClass, parse, spokenLine } from '../../js/vendor/spw-reader/reader.min.js'

export type Stability = 'read' | 'ambiguous' | 'incomplete'

type Kind = 'matter' | 'open' | 'close' | 'particle' | 'mark' | 'key'
type Role = 'matter' | 'open' | 'close' | 'particle' | 'key' | 'join' | 'prefix' | 'postfix' | 'lone'

export interface Atom { value: string; kind: Kind; role: Role }

export interface Counts { words: number; marks: number; opens: number; closes: number; particles: number }

export interface Reactant {
  source: string
  atoms: Atom[]
  /** Open bounds less close bounds. */
  charge: number
  /** A loose mark, a key's colon or an open bound at the edge, free to grip what comes next to it. */
  hands: { left: boolean; right: boolean }
  stability: Stability
  counts: Counts
}

export type Reaction =
  | {
    product: string
    /** read or ambiguous as the reader says; ion for a key filled inside a bound still open. */
    stability: Exclude<Stability, 'incomplete'> | 'ion'
    /** For an ion, the closes it still waits for, innermost first. */
    waits: string
    /** a then b as dropped, or b then a. */
    order: 'ab' | 'ba'
    said: string
    kept: { before: Counts & { charge: number }; after: Counts & { charge: number } }
    notes: string[]
  }
  | { product: null; why: 'unread' | 'no-hand' | 'after-particle' | 'unstable' | 'too-long' }

const acts = new Set(glyphsOfClass('act'))
const joins = glyphsOfClass('join')
/** Glyphs that act before a name and join between two parts: . ~ ^ & @ */
const BOTH = new Set(joins.filter(glyph => acts.has(glyph)))
const JOIN_ONLY = new Set(joins.filter(glyph => !acts.has(glyph)))
const SPACED = new Set(['->', '~>', '=>', '<>', ';', ',', '|', '||'])
const DOUBLED = /(\^\^|\?\?|!!|~~|\*\*)/
export const MAX_PRODUCT = 64

const SKIP = new Set(['EOF', 'WHITESPACE', 'NEWLINE', 'COMMENT'])

function stabilityOf(source: string): Stability {
  const read = parse(source, { eventPolicy: 'none' }) as ReturnType<typeof parse> & { completeness?: { complete?: boolean } }
  const expression = read.ast?.expression as { type?: string; expressions?: unknown[] } | undefined
  if (!read.success || read.errors.length || read.completeness?.complete === false || expression?.type !== 'Sequence') return 'incomplete'
  return expression.expressions?.length === 1 ? 'read' : 'ambiguous'
}

function kindOf(type: string): Kind {
  if (type === 'CONTAINER_OPEN' || type === 'CAPSULE_OPEN') return 'open'
  if (type === 'CONTAINER_CLOSE' || type === 'CAPSULE_CLOSE') return 'close'
  if (type === 'PARTICLE' || type === 'APPOSITION') return 'particle'
  if (type === 'COLON') return 'key'
  if (type === 'OPERATOR' || type === 'CONNECTOR' || type === 'COMMA' || type === 'SEMICOLON' || type === 'PIPE') return 'mark'
  return 'matter'
}

/** One expression as a reactant, or null where the reader finds nothing in it. */
export function readReactant(source: string): Reactant | null {
  const text = source.trim()
  if (!text) return null
  let tokens
  try {
    tokens = parse(text, { eventPolicy: 'none' }).tokens
  } catch {
    return null
  }
  const atoms: Atom[] = tokens.filter(token => !SKIP.has(token.type)).map(token => {
    const kind = kindOf(token.type)
    return { value: token.value, kind, role: kind === 'mark' ? 'lone' : kind }
  })
  if (!atoms.length) return null
  const ends = (atom?: Atom) => Boolean(atom && (atom.kind === 'matter' || atom.kind === 'close' || atom.kind === 'particle' || atom.role === 'postfix'))
  const starts = (atom?: Atom) => Boolean(atom && (atom.kind === 'matter' || atom.kind === 'open' || atom.kind === 'particle'))
  atoms.forEach((atom, index) => {
    if (atom.kind !== 'mark') return
    const before = atoms[index - 1]
    const after = atoms[index + 1]
    if (JOIN_ONLY.has(atom.value)) atom.role = 'join'
    else if (BOTH.has(atom.value) && ends(before) && starts(after)) atom.role = 'join'
    else if (ends(before)) atom.role = 'postfix'
    else if (after) atom.role = 'prefix'
  })
  const count = (kind: Kind) => atoms.filter(atom => atom.kind === kind).length
  const counts: Counts = { words: count('matter'), marks: count('mark') + count('key'), opens: count('open'), closes: count('close'), particles: count('particle') }
  const charge = counts.opens - counts.closes
  const first = atoms[0]
  const last = atoms[atoms.length - 1]
  const marksOnly = atoms.every(atom => atom.kind === 'mark' && atom.role !== 'join')
  const left = marksOnly || first.role === 'join' || first.kind === 'close' || (first.role === 'prefix' && BOTH.has(first.value))
  const right = marksOnly || last.kind === 'key' || last.role === 'join' || last.role === 'prefix' || last.role === 'lone' || charge > 0
  return { source: text, atoms, charge, hands: { left, right }, stability: stabilityOf(text), counts }
}

/** a then b, written as the reader would want them side by side. */
export function writeTogether(a: Reactant, b: Reactant): string {
  const last = a.atoms[a.atoms.length - 1].value
  const first = b.atoms[0].value
  const key = a.atoms[a.atoms.length - 1].kind === 'key'
  return key || SPACED.has(last) || SPACED.has(first) ? `${a.source} ${b.source}` : `${a.source}${b.source}`
}

const CLOSES: Record<string, string> = { '[': ']', '{': '}', '(': ')', '<': '>' }

/** The closes an expression's open bounds still wait for, innermost first. */
export function closesWaited(reactant: Reactant): string {
  const open: string[] = []
  for (const atom of reactant.atoms) {
    if (atom.kind === 'open') open.push(CLOSES[atom.value.slice(-1)] ?? '')
    else if (atom.kind === 'close') open.pop()
  }
  return open.reverse().join('')
}

type Attempt = { product: Reactant; order: 'ab' | 'ba'; ion?: string } | { why: 'no-hand' | 'after-particle' | 'unstable' | 'too-long' }

function attempt(a: Reactant, b: Reactant, order: 'ab' | 'ba'): Attempt {
  const last = a.atoms[a.atoms.length - 1]
  if (last.kind === 'particle') return { why: 'after-particle' }
  const aGrips = a.hands.right && (last.kind === 'mark' || last.kind === 'key')
  const bGrips = b.hands.left && b.atoms[0].kind === 'mark'
  if (!aGrips && !bGrips && !(a.charge > 0 && b.charge < 0)) return { why: 'no-hand' }
  const written = writeTogether(a, b)
  if (written.length > MAX_PRODUCT) return { why: 'too-long' }
  const product = readReactant(written)
  if (!product) return { why: 'unstable' }
  if (product.stability !== 'incomplete') return { product, order }
  // A key filled inside a bound still open: an ion, if its closes are all it lacks.
  const waits = last.kind === 'key' && product.charge > 0 ? closesWaited(product) : ''
  if (waits && readReactant(`${written}${waits}`)?.stability === 'read') return { product, order, ion: waits }
  return { why: 'unstable' }
}

const RANK: Record<Stability, number> = { read: 2, ambiguous: 1, incomplete: 0 }
const rankOf = (each: { product: Reactant; ion?: string }) => (each.ion ? 0.5 : RANK[each.product.stability])
const WHY_RANK = { unstable: 3, 'too-long': 2, 'no-hand': 1, 'after-particle': 0 } as const

const withCharge = (counts: Counts, charge: number) => ({ ...counts, charge })

function notesOf(a: Reactant, b: Reactant, product: Reactant): string[] {
  const notes: string[] = []
  const before = a.counts.words + b.counts.words
  if (product.counts.words < before && product.atoms.some(atom => atom.kind === 'matter' && /\w\.\w/.test(atom.value))) notes.push('fused into one word')
  if (DOUBLED.test(product.source)) notes.push('two acts kept')
  if (product.charge === 0 && (a.charge !== 0 || b.charge !== 0)) notes.push('charges cancel')
  if (a.atoms[a.atoms.length - 1].kind === 'key' || b.atoms[b.atoms.length - 1].kind === 'key') notes.push('key filled')
  const roles = (reactants: Reactant[], glyph: string) => reactants.flatMap(each => each.atoms).filter(atom => atom.kind === 'mark' && atom.value === glyph).map(atom => atom.role)
  for (const glyph of BOTH) {
    const was = roles([a, b], glyph)
    const now = roles([product], glyph)
    if (was.length && was.length === now.length && was.includes('prefix') && now.includes('join') && !was.includes('join')) notes.push(`${glyph} now joins`)
  }
  return notes
}

/**
 * Bring b to a. The product is whichever order (a then b, or b then a) reads
 * best; with neither, why nothing formed.
 */
export function react(aSource: string, bSource: string): Reaction {
  const a = readReactant(aSource)
  const b = readReactant(bSource)
  if (!a || !b) return { product: null, why: 'unread' }
  const tries = [attempt(a, b, 'ab'), attempt(b, a, 'ba')]
  const formed = tries.filter((each): each is { product: Reactant; order: 'ab' | 'ba'; ion?: string } => 'product' in each)
    .sort((x, y) => rankOf(y) - rankOf(x) || Math.abs(x.product.charge) - Math.abs(y.product.charge))
  if (!formed.length) {
    const why = tries.map(each => ('why' in each ? each.why : 'no-hand')).sort((x, y) => WHY_RANK[y] - WHY_RANK[x])[0]
    return { product: null, why }
  }
  const { product, order, ion = '' } = formed[0]
  const sum = (key: keyof Counts) => a.counts[key] + b.counts[key]
  let said = ''
  try {
    said = spokenLine(product.source).text
  } catch {
    // The product still reads; it only goes unsaid.
  }
  return {
    product: product.source,
    stability: ion ? 'ion' : (product.stability as Exclude<Stability, 'incomplete'>),
    waits: ion,
    order,
    said,
    kept: {
      before: withCharge({ words: sum('words'), marks: sum('marks'), opens: sum('opens'), closes: sum('closes'), particles: sum('particles') }, a.charge + b.charge),
      after: withCharge(product.counts, product.charge),
    },
    notes: notesOf(a, b, product),
  }
}

const WHY: Record<Exclude<Reaction, { product: string }>['why'], string> = {
  unread: 'nothing to read',
  'no-hand': 'no free hand meets',
  'after-particle': 'nothing acts after a particle',
  unstable: 'it would not read',
  'too-long': 'too long to hold',
}

/** What the handle says of a reaction, a + b → product, or why it did not take. */
export function reactionSaid(a: string, b: string, reaction: Reaction): string {
  if (reaction.product === null) return `${a} + ${b} · ${WHY[reaction.why]}`
  const tail = [reaction.stability === 'ambiguous' ? 'resonance' : '', ...reaction.notes, reaction.waits ? `still open: ${reaction.waits}` : ''].filter(Boolean).join(' · ')
  return `${a} + ${b} → ${reaction.product}${tail ? ` · ${tail}` : ''}`
}
