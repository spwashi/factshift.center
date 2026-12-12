// A body is read at one of three strata, kept for the visit by its place and
// its word, as a node keeps its place by role and name:
//   0  as written   its nodes give way to one node that reads the brace as
//                   written, {seed, water}; the line is not changed, only how
//                   this canvas reads it (a brace is already a fold,
//                   .spw/caches/language-surface-wonders-2026-11.spw#accordion)
//   1  by its parts the parts drawn in their seats, the canvas's default
//   2  as particles its braces drawn as a charged pair (particles.ts)
// A body nobody set reads at 1, or at 2 while the menu reads every line as
// particles (reading.ts), or at 0 when it sits as deep as the menu's depth
// reaches or deeper: progressive, so a deep line opens a level at a time, by
// hand or by entering it. A body opened by hand there is kept open. An edit
// that moves the body or renames its word finds no entry, so nothing stays
// folded where its reader cannot find it.
//
// A question stays open. A body whose word leads with ? is never set as
// written by hand: it closes when the line answers it, not when it is put
// away (.agents/plans/spw-planes/physics.spw, "A question should remain open
// even after interaction").
import { depthReach, particlesOn } from "./reading";
import { depthOfPath, foldsAtDepth, foldsAway } from "../../../ts/simulation/depth-reach";

export { depthOfPath, foldsAway };

export type Stratum = 0 | 1 | 2;
const strata = new Map<string, Stratum>();

const keyOf = (path: string, word: string): string => `${path}|${word}`;

/** The stratum a body reads at when no hand set one: as written past the menu's depth, else by its parts or as particles. */
function defaultStratum(path: string, word: string): Stratum {
  if (foldsAtDepth(path, word, depthReach())) return 0;
  return particlesOn() ? 2 : 1;
}

/** The stratum a body is read at. */
export function stratumOf(path: string, word: string): Stratum {
  return strata.get(keyOf(path, word)) ?? defaultStratum(path, word);
}

/** Open a body by hand: its fold is let go, or, where the depth would fold it, it is kept open. */
function openBody(path: string, word: string): void {
  if (defaultStratum(path, word) === 0) strata.set(keyOf(path, word), 1);
  else if (strata.get(keyOf(path, word)) === 0) strata.delete(keyOf(path, word));
}

/** Whether the body at `path`, under `word`, is drawn as written. */
export const isFolded = (path: string, word: string): boolean => stratumOf(path, word) === 0;

/** Whether the body's braces are drawn as a charged pair. */
export const isParticled = (path: string, word: string): boolean => stratumOf(path, word) === 2;

/**
 * Step a body one stratum: +1 toward particles, −1 toward as written.
 * Returns the stratum it reads at now, or "question" when a question's body
 * was asked to go below its parts.
 */
export function stepStratum(path: string, word: string, by: 1 | -1): Stratum | "question" {
  const now = stratumOf(path, word);
  const next = Math.max(0, Math.min(2, now + by)) as Stratum;
  if (next === 0 && !foldsAway(word)) return "question";
  strata.set(keyOf(path, word), next);
  return next;
}

/** Read a body at a stratum (the right rail's how). A question's body is not set as written: returns false. */
export function setStratum(path: string, word: string, stratum: Stratum): boolean {
  if (stratum === 0 && !foldsAway(word)) return false;
  strata.set(keyOf(path, word), stratum);
  return true;
}

/** Fold or open the body at `path` as told; a question's body stays open. */
export function setFold(path: string, word: string, folded: boolean): void {
  if (folded && foldsAway(word)) strata.set(keyOf(path, word), 0);
  else if (!folded) openBody(path, word);
}

/** Open every fold, and let every body read at the menu's stratum again. */
export function clearFolds(): void {
  strata.clear();
}

/**
 * Fold or open the body at `path`. Returns what it is now: "folded",
 * "open", or "question" when a question's body was asked to fold.
 */
export function toggleFold(path: string, word: string): "folded" | "open" | "question" {
  const key = keyOf(path, word);
  if (stratumOf(path, word) === 0) {
    openBody(path, word);
    return "open";
  }
  if (!foldsAway(word)) return "question";
  strata.set(key, 0);
  return "folded";
}

/** The body's path from a region or a node of the held line: anatomy:part1:definition → anatomy:part1. */
export function bodyPathOf(id: string): string | null {
  const match = /^(anatomy(?::[ab]|:part\d+)*):(?:definition|word|literal)$/.exec(id);
  return match ? match[1] : null;
}
