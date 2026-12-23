// What a line says, and what it has stopped saying. When one line follows
// another, the words both say stay in front. A word only the last one said has
// left its scope: it goes behind the frame (ui/canvas-edge.ts), remembering
// what held it, so a tap can put it back there.
//
// Pure. The reading is the workbench's, as the canvas reads it (open-forms.ts).
import { splitMarks, type SlotReading } from '../../js/vendor/spw-reader/reader.min.js'
import { readLine } from '../../js/modes/spw/open-forms.ts'

export interface Said {
  /** The word without its marks: how it is known again. */
  name: string
  /** As it was written, with all it held. */
  text: string
  /** The word by itself. */
  word: string
  /** The word that held it, or nothing for a line's own. */
  holder: string
  /** Where it was written: in a body, in a ( ) or a < >, or as the line's own word. */
  slot: 'word' | 'part' | 'scene' | 'concept'
  held: Said[]
}

/** The most words kept behind the frame. */
const MOST = 12

const nameOf = (word: string): string => splitMarks(word).name.trim() || word.trim()

function said(reading: SlotReading, text: string, holder: string, slot: Said['slot']): Said[] {
  if (reading.compound) {
    const { left, right } = reading.compound
    return [left, right].flatMap(side => said(side, side.source.slice(side.start, side.end).trim(), holder, slot))
  }
  // A key and its value ("seed: water") is one thing, said by its key.
  const word = reading.word.text.trim()
  const name = nameOf(word)
  const held: Said[] = reading.parts.flatMap(part => said(part.reading, part.text.trim(), name, 'part'))
  for (const key of ['scene', 'concept'] as const) {
    const inside = reading.slots[key]?.text.trim()
    if (inside) held.push({ name: inside, text: inside, word: inside, holder: name, slot: key, held: [] })
  }
  return name ? [{ name, text, word, holder, slot, held }] : held
}

/** Every word a line says, each with what it holds. */
export const wordsOf = (line: string): Said[] => (line.trim() ? said(readLine(line.trim()), line.trim(), '', 'word') : [])

const all = (words: readonly Said[]): Said[] => words.flatMap(word => [word, ...all(word.held)])
const namesIn = (line: string): Set<string> => new Set(all(wordsOf(line)).map(word => word.name))

/** What `before` said and `after` does not, in the order it was written. A word that went with all it held is one thing. */
export function leftBetween(before: string, after: string): Said[] {
  const still = namesIn(after)
  const earlier = namesIn(before)
  const added = [...still].filter(name => !earlier.has(name))
  // A word being typed is still that word: rain, on its way to rainy, has not left.
  const isTyped = (name: string) => added.some(next => next.startsWith(name) || name.startsWith(next))
  const left: Said[] = []
  const visit = (word: Said): void => {
    if (still.has(word.name) || isTyped(word.name)) return word.held.forEach(visit)
    const stayed = all(word.held).some(each => still.has(each.name))
    left.push(stayed ? { ...word, text: word.word, held: [] } : word)
    if (stayed) word.held.forEach(visit)
  }
  wordsOf(before).forEach(visit)
  return left
}

/** What lies behind the frame once `after` follows `before`: the latest to leave first, and nothing the line says again. */
export function behind(lying: readonly Said[], before: string, after: string, most = MOST): Said[] {
  const still = namesIn(after)
  const seen = new Set<string>()
  return [...leftBetween(before, after), ...lying]
    .filter(word => !still.has(word.name) && !seen.has(word.name) && Boolean(seen.add(word.name)))
    .slice(0, most)
}

const JOINS: Record<string, string> = { ',': ', ', ';': '; ', '~>': ' ~> ', '.': '.' }

/** A place to write in a line: where it is, and what is written before and after what goes there. */
type Seat = { at: number; lead: string; tail: string }

/** Where one more part goes in an expression: at the end of its body, or in a body of its own after its word. */
function seatIn(reading: SlotReading, slot: Said['slot']): Seat {
  const open = reading.slots[slot === 'scene' ? 'scene' : slot === 'concept' ? 'concept' : 'body']
  if (open) {
    const lead = !open.text.trim() ? '' : slot === 'scene' || slot === 'concept' ? '.' : JOINS[reading.separator] ?? ', '
    return { at: open.innerStart + open.text.trimEnd().length, lead, tail: '' }
  }
  const [opens, closes] = slot === 'scene' ? '()' : slot === 'concept' ? '<>' : '{}'
  // A body stands before a ( ) and a < >, and after a [ ].
  const after = slot === 'scene' || slot === 'concept' ? reading.restStart : (reading.slots.mode?.end ?? reading.word.end)
  return { at: after, lead: opens, tail: closes }
}

/** The line with a word that left it written back: in the word that held it, or in the line's own when that one is gone too. */
export function putBack(line: string, word: Said): string {
  const whole = readLine(line)
  let home: Seat | null = null
  const look = (reading: SlotReading): void => {
    if (home) return
    if (reading.compound) {
      look(reading.compound.left)
      look(reading.compound.right)
    } else if (word.holder && nameOf(reading.word.text) === word.holder) {
      home = seatIn(reading, word.slot)
    } else {
      reading.parts.forEach(part => look(part.reading))
    }
  }
  look(whole)
  const own = whole.compound ? whole.compound.left : whole
  const { at, lead, tail } = (home as Seat | null) ?? seatIn(own, 'part')
  return line.slice(0, at) + lead + word.text + tail + line.slice(at)
}
