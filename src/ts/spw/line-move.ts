// One word of a line taken from its place and set in another: along its own
// body, into a body inside or outside it, or in from nowhere. A place is named
// as the canvas names it: ["part1", "part0"] is the first part of the second
// part's body. Pure: it is handed the way to edit one place of a line
// (modes/spw/line-slots.ts), which leaves every other byte as written.

/** One place of a line, edited: its ( ) and < > as text, and the parts of its body. */
export type EditPlace = (line: string, place: string[], edit: (target: string, slots: { scene: string; concept: string }, parts: string[]) => void) => string

export interface Move {
  /** What is taken: a part, a ( ) or a < >. Null for a word that was not in the line. */
  from: string[] | null
  /** The expression whose body it goes into, as places are named before the move. */
  into: string[]
  /** How many of that body's other parts are read before it. */
  index: number
}

const partAt = (segment = ''): number | null => {
  const found = /^part(\d+)$/.exec(segment)
  return found && Number(found[1])
}
/** Whether a place is inside another, or is it. */
export const isWithin = (path: readonly string[], root: readonly string[]): boolean =>
  root.length <= path.length && root.every((segment, at) => path[at] === segment)
const isSame = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && isWithin(a, b)

/** Whether a move changes nothing: back where it was, or into itself. */
export const staysPut = ({ from, into, index }: Move): boolean =>
  Boolean(from && (isWithin(into, from) || (isSame(into, from.slice(0, -1)) && partAt(from.at(-1)) === index)))

/** What a place is called once the move is made. */
export function placeAfter(path: readonly string[], move: Move): string[] {
  const { from, into, index } = move
  if (staysPut(move)) return [...path]
  if (from && isWithin(path, from)) return [...placeAfter(into, move), `part${index}`, ...path.slice(from.length)]
  const taken = partAt(from?.at(-1))
  return path.map((segment, depth) => {
    let at = partAt(segment)
    if (at === null) return segment
    const above = path.slice(0, depth)
    if (from && taken !== null && at > taken && isSame(above, from.slice(0, -1))) at -= 1
    if (at >= index && isSame(above, into)) at += 1
    return `part${at}`
  })
}

/** The line once the move is made, or as it was when it cannot be. `word` is what comes in from nowhere. */
export function moveInLine(editPlace: EditPlace, line: string, move: Move, word = ''): string {
  const { from, into, index } = move
  if (staysPut(move)) return line
  const own = from?.slice(0, -1) ?? []
  const role = from?.at(-1) ?? ''
  const at = partAt(role)
  const slot = role === 'concept' ? 'concept' : 'scene'
  if (from && at !== null && isSame(own, into)) {
    return editPlace(line, [...own, ''], (_target, _slots, parts) => {
      const moved = parts.splice(at, 1)
      parts.splice(index, 0, ...moved)
    })
  }
  let moved = word
  if (from) editPlace(line, [...own, ''], (_target, slots, parts) => { moved = at === null ? slots[slot] : parts[at] ?? '' })
  if (!moved) return line
  // In before out: when one of the two cannot be written, neither is.
  const put = editPlace(line, [...into, ''], (_target, _slots, parts) => {
    // A word alone in its braces has no separator to follow: two are a list.
    if (parts.length === 1) parts[0] = (index ? [parts[0], moved] : [moved, parts[0]]).join(', ')
    else parts.splice(index, 0, moved)
  })
  if (put === line || !from) return put
  // It may have gone into a body it was inside of, ahead of where it was.
  const old = placeAfter(from, { from: null, into, index })
  const left = editPlace(put, [...old.slice(0, -1), ''], (_target, slots, parts) => {
    if (at === null) slots[slot] = ''
    else parts[partAt(old.at(-1))!] = ''
  })
  return left === put ? line : left
}
