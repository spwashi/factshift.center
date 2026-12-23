// The faces a line can be set in. Mono is the one the language is written in.
// Book sets words the way a page does: a text cut, a heavier one for the word
// that names a line, and the italic for what is said aside, a scene or a
// concept. Marks and modes are the language's own and stay in mono in both.
//
// The layout is measured in monospace characters. How many of them a word takes
// up in its own face is asked here, so a slip is as wide as what is on it.

/** A monospace character, in ems. */
export const CHAR = 0.6

export const FACES = ['mono', 'book'] as const
export type Face = (typeof FACES)[number]
/** What a stretch is set in: one of the book's cuts, or the language's own face. */
export type Cut = 'text' | 'title' | 'italic' | 'mono'

let face: Face = 'mono'
export const setFace = (next: Face): Face => (face = next)

/** The book face is drawn this much larger, so its small letters stand as tall as mono's do (aspects/faces.scss, size-adjust). */
export const GROWN = 1.18

// Newsreader's letters from the space to the tilde, in hundredths of an em.
const WIDTHS: Record<Exclude<Cut, 'mono'>, readonly number[]> = {
  text: [
    23,27,35,57,57,78,72,20,29,29,44,51,24,35,23,40,57,57,57,57,57,57,57,57,
    57,57,25,27,51,51,51,44,89,71,64,71,76,64,59,75,80,34,45,73,60,98,77,78,
    61,78,65,55,67,77,69,97,72,68,63,33,40,33,51,41,50,46,55,44,56,46,35,50,
    56,28,25,54,27,83,57,53,56,54,39,38,34,54,53,74,51,52,43,32,25,32,51],
  title: [
    22,27,37,61,61,81,74,20,28,28,41,53,25,34,24,39,61,61,61,61,61,61,61,61,
    61,61,27,27,53,53,53,46,89,74,68,71,78,67,61,76,83,36,45,77,63,102,77,79,
    65,79,70,57,71,78,72,102,74,71,66,31,39,31,53,41,50,49,57,46,58,48,37,51,
    58,29,27,57,28,86,59,54,58,57,42,40,38,57,55,78,53,55,46,30,23,30,53],
  italic: [
    23,27,35,57,57,81,69,19,28,28,43,52,23,34,22,41,57,57,57,57,57,57,57,65,
    57,57,26,27,52,52,52,45,91,68,63,68,74,62,57,73,77,33,42,70,57,94,74,75,
    59,75,63,54,63,74,66,92,68,65,61,32,38,32,52,39,50,49,47,38,50,40,31,42,
    50,29,26,48,26,77,54,45,51,46,40,35,32,52,47,67,49,48,42,32,25,32,52],
}
/** What is not on a plain keyboard, near enough in every cut. */
const OTHERS: Readonly<Record<string, number>> = {
  '\u2014': 67, '\u2013': 50, '\u2026': 65, '\u2018': 24, '\u2019': 24, '\u201c': 42, '\u201d': 42,
  '\u00a0': 23, '\u00d7': 52, '\u00b0': 38, '\u00b7': 25, '\u2022': 41, '\u00f8': 54, '\u00e6': 71, '\u00df': 62,
}

/** How wide a word is in the face it is set in, in monospace characters. */
export function charsOf(text: string, cut: Cut = 'text'): number {
  if (face === 'mono' || cut === 'mono') return text.length
  let wide = 0
  for (const letter of text.normalize('NFD')) {
    if (/\p{M}/u.test(letter)) continue
    wide += OTHERS[letter] ?? WIDTHS[cut][letter.charCodeAt(0) - 32] ?? (100 * CHAR) / GROWN
  }
  return (wide * GROWN) / 100 / CHAR
}
