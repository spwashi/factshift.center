// Where a word let go on a page of type would be read. Words on one row are
// passed from left to right; a word with rows to itself, and whatever it
// holds, is passed over or under. Pure.
import type { Spot } from './slip.ts'

export interface Written {
  left: number
  right: number
  top: number
  bottom: number
  /** Nothing else stands on its rows. */
  alone?: boolean
  /** How far a picture stands over it. */
  over?: number
}

const middle = (word: Written): number => (word.top + word.bottom) / 2

/** How many of these words, given in the order they are read, are read before a point. */
export function readBefore(words: readonly Written[], at: Spot): number {
  const rows: number[][] = []
  words.forEach((word, index) => {
    const first = rows.length ? words[rows.at(-1)![0]] : null
    if (first && !first.alone && !word.alone && Math.abs(middle(first) - middle(word)) < (word.bottom - word.top) / 2) rows.at(-1)!.push(index)
    else rows.push([index])
  })
  let near: number[] | null = null
  let least = Infinity
  for (const row of rows) {
    const top = Math.min(...row.map(index => words[index].top - (words[index].over ?? 0)))
    const bottom = Math.max(...row.map(index => words[index].bottom))
    // Inside a row counts as on it; between two, the nearer middle settles it.
    const off = Math.max(0, top - at.y, at.y - bottom) * 1000 + Math.abs((top + bottom) / 2 - at.y)
    if (off < least) [near, least] = [row, off]
  }
  if (!near) return 0
  const first = words[near[0]]
  if (first.alone) return near[0] + (at.y > middle(first) ? 1 : 0)
  return near.find(index => (words[index].left + words[index].right) / 2 > at.x) ?? near.at(-1)! + 1
}
