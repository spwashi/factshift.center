// The pictures words were given, kept by the word. A picture belongs to what it
// is a picture of, so it goes where its word goes: through an edit, into
// another line that says it, onto the table and back. Pure: nodes/data/pictures.ts
// keeps the book in this browser. No picture is sent anywhere, or put in a link.
import { identityOf } from '../spw/word.ts'
import { isSafeLocalImageHref, type Picture } from '../simulation/view/picture.ts'

export interface Kept extends Picture {
  href: string
  /** Which of the line's mentions of the word wears it, from 0; -1 when it was given to one on the table. */
  at: number
  /** When it was given, or last sized. */
  since: number
}
export type Book = ReadonlyMap<string, Kept>
/** A word on the canvas. `loose`: no line holds it. */
export interface Said { id: string; name: string; loose?: boolean }

/** What a word is kept by: itself, without its marks, however it is written. */
export const keyOf = (name: unknown): string => identityOf(name).toLowerCase().replace(/\s+/g, ' ')

/**
 * Which word wears each picture: the one it was given to while that is said,
 * else the first that says it. One picture is worn once, however often its word
 * is written. `words` come in the order they are read.
 */
export function worn(words: readonly Said[], book: Book): Map<string, Kept> {
  const said = new Map<string, Said[]>()
  for (const word of book.size ? words : []) {
    const key = keyOf(word.name)
    if (book.has(key)) said.set(key, [...(said.get(key) ?? []), word])
  }
  const wearers = new Map<string, Kept>()
  said.forEach((each, key) => {
    const kept = book.get(key)!
    const inLine = each.filter(word => !word.loose)
    const loose = each.find(word => word.loose)
    wearers.set((kept.at < 0 ? loose ?? inLine[0] : inLine[kept.at] ?? inLine[0] ?? loose!).id, kept)
  })
  return wearers
}

/** Where a word stands among those that say the same, as `Kept.at` has it. */
export function mentionOf(words: readonly Said[], id: string): number {
  const word = words.find(each => each.id === id)
  if (!word || word.loose) return -1
  return words.filter(each => !each.loose && keyOf(each.name) === keyOf(word.name)).findIndex(each => each.id === id)
}

/** The room pictures may take in this browser, in characters. */
export const ROOM = 2_000_000
const sizeOf = (book: Book): number => [...book.values()].reduce((sum, kept) => sum + kept.href.length, 0)

/**
 * Keep a picture for a word. When there is no room, the ones kept longest are
 * let go, never one whose word is on the canvas (`shown`); null when that still
 * leaves none.
 */
export function keep(book: Book, name: string, picture: Kept, shown: Iterable<string> = [], room = ROOM): { book: Book; dropped: string[] } | null {
  const next = new Map(book).set(keyOf(name), picture)
  const spared = new Set([...shown].map(keyOf)).add(keyOf(name))
  const oldest = [...next].filter(([key]) => !spared.has(key)).sort((a, b) => a[1].since - b[1].since)
  const dropped: string[] = []
  while (sizeOf(next) > room) {
    const [out] = oldest.shift() ?? []
    if (out === undefined) return null
    next.delete(out)
    dropped.push(out)
  }
  return { book: next, dropped }
}

/** Take a word's picture off. */
export function without(book: Book, name: string): Book {
  const next = new Map(book)
  next.delete(keyOf(name))
  return next
}

/** The book as it was kept. An entry that is not a picture this page may draw is left out. */
export function readBook(text: string | null | undefined): Book {
  let entries: unknown
  try {
    entries = JSON.parse(text || '[]')
  } catch {
    return new Map()
  }
  const book = new Map<string, Kept>()
  for (const entry of Array.isArray(entries) ? entries : []) {
    const [word, kept] = Array.isArray(entry) ? (entry as [unknown, Partial<Kept> | null]) : []
    if (typeof word !== 'string' || !word || !isSafeLocalImageHref(kept?.href)) continue
    const { href, ratio, side, at, since } = kept as Kept
    book.set(word, { href, ratio: Number(ratio) || 1, ...(side ? { side: Number(side) } : {}), at: Number(at) || 0, since: Number(since) || 0 })
  }
  return book
}
export const writeBook = (book: Book): string => JSON.stringify([...book])
