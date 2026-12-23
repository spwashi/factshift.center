// Words written one after another: where each is laid, and where the next one
// starts. They stand side by side while there is room, then on a row below, so
// a thought keeps the order it was had in. Measures are the screen's.

/** A row being written: where it began, where the next word starts, its middle, and the tallest slip on it. */
export interface WordRow {
  from: number
  at: number
  y: number
  deep: number
}

/** What there is to write in, and how tall a slip of one line is. */
export interface WordRoom {
  left: number
  right: number
  bottom: number
  line: number
}

const BESIDE = 18
const BELOW = 12
const EDGE = 8
// The least room a word is begun in.
const LEAST = 96

/** The row a word begins when it is written round one place. */
export const rowRound = (x: number, y: number, w: number): WordRow => ({ from: x - w / 2, at: x - w / 2, y, deep: 0 })

/** Where a slip of this size is laid (its middle), and where the one after it starts; nowhere once the table ends. */
export function layWord(row: WordRow, size: { w: number; h: number }, room: WordRoom): { x: number; y: number; next: WordRow | null } {
  let { at, y, deep } = row
  // A word with no room left beside the others begins a row of its own.
  if (at > row.from && at + size.w > room.right - EDGE) {
    y += (deep + size.h) / 2 + BELOW
    at = row.from
    deep = 0
  }
  at = Math.max(room.left + EDGE, Math.min(at, room.right - EDGE - size.w))
  deep = Math.max(deep, size.h)
  const from = deep === size.h && at < row.from ? at : row.from
  const beside = at + size.w + BESIDE
  const below = y + (deep + room.line) / 2 + BELOW
  const next = beside + LEAST <= room.right ? { from, at: beside, y, deep }
    : below + room.line / 2 <= room.bottom ? { from, at: from, y: below, deep: 0 }
    : null
  return { x: at + size.w / 2, y, next }
}
