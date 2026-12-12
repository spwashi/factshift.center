// How deep a line is drawn. A body sits at a depth (the line's own at 0, a
// body in one of its parts at 1); the reading's depth (reading.ts) is how many
// levels are drawn by their parts, and a body that deep or deeper reads as
// written until a hand opens it or the line is entered there (brace-folds.ts).
// A question's body never folds: it closes when the line answers it.
// Pure: no imports.

/** The reading's depths, in words: how many levels of bodies are drawn by their parts. */
export const DEPTHS = [
  { word: 'all', reach: Infinity },
  { word: 'two', reach: 2 },
  { word: 'one', reach: 1 },
] as const

export type DepthWord = (typeof DEPTHS)[number]['word']

export const DEPTH_WORDS: readonly DepthWord[] = DEPTHS.map(step => step.word)

/** How many levels a depth word draws: all of them for a word it does not know. */
export const reachOf = (word: string): number => DEPTHS.find(step => step.word === word)?.reach ?? Infinity

/** How deep a body sits: the line's own at 0, a body in one of its parts at 1. */
export const depthOfPath = (path: string): number => (path.match(/:part\d+/g) ?? []).length

/** Whether a body may fold: a question's may not. */
export const foldsAway = (word: string): boolean => !word.startsWith('?')

/** Whether a body nobody set reads as written: it sits as deep as `reach` or deeper, and is no question. */
export const foldsAtDepth = (path: string, word: string, reach: number): boolean =>
  foldsAway(word) && depthOfPath(path) >= reach
