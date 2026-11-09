// A body can be folded: its nodes give way to one node that reads the brace
// as written, {seed, water}, and opening it draws the parts again. The line
// is not changed; only how this canvas reads it (a brace is already a fold,
// .spw/caches/language-surface-wonders-2026-11.spw#accordion: the open half
// the place, the close half where the fold ends).
//
// A fold is kept for the visit, by the body's place and its word, as a node
// keeps its place by role and name: an edit that moves the body or renames
// its word opens it again, so nothing stays folded where its reader cannot
// find it.
//
// A question stays open. A body whose word leads with ? is never folded by
// hand: it closes when the line answers it, not when it is put away
// (.agents/plans/spw-planes/physics.spw, "A question should remain open even
// after interaction").

const folds = new Set<string>();

const keyOf = (path: string, word: string): string => `${path}|${word}`;

/** Whether a body may fold: a question's may not. */
export const foldsAway = (word: string): boolean => !word.startsWith("?");

/** Fold or open the body at `path` as told; a question's body stays open. */
export function setFold(path: string, word: string, folded: boolean): void {
  if (folded && foldsAway(word)) folds.add(keyOf(path, word));
  else folds.delete(keyOf(path, word));
}

/** Open every fold. */
export function clearFolds(): void {
  folds.clear();
}

/** Whether the body at `path`, under `word`, is drawn as written. */
export function isFolded(path: string, word: string): boolean {
  return folds.has(keyOf(path, word));
}

/**
 * Fold or open the body at `path`. Returns what it is now: "folded",
 * "open", or "question" when a question's body was asked to fold.
 */
export function toggleFold(path: string, word: string): "folded" | "open" | "question" {
  const key = keyOf(path, word);
  if (folds.delete(key)) return "open";
  if (!foldsAway(word)) return "question";
  folds.add(key);
  return "folded";
}

/** The body's path from a region or a node of the held line: anatomy:part1:definition → anatomy:part1. */
export function bodyPathOf(id: string): string | null {
  const match = /^(anatomy(?::[ab]|:part\d+)*):(?:definition|word|literal)$/.exec(id);
  return match ? match[1] : null;
}
