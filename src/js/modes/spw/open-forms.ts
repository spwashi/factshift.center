// Forms the slot reader stops short of, read as the writer meant them
// (creator, 2026-12-17). A container opens a space to wonder about, so
// `spwashi[` is spwashi with a mode still open: its closer is implied and
// what goes inside is not written yet. Marks written after an expression
// (`home{a}?`, `remember{rain}~!`) are its postfix marks, not text the
// reader left over or a join with an empty line. A mark that crosses to the
// other side of its word changes what it does: glued prefix marks bind right
// to left, postfix marks left to right (docs/learn/perspective-and-form.md),
// so `~!x` is ~(!(x)) and `x~!` is !(~(x)).
//
// This module reads only; line-slots.ts and line-anatomy.ts draw and edit with it.
// It imports nothing but the reader build, so the tests can load it alone.
//
// Workbench relation: bridge. The reader keeps an unclosed opener as rest
// (release 2026.12.13); workbench PR #4 reports it as a hole, which this can
// use once a release with holes is vendored.
import { readLine, splitMarks, type SlotKey } from "../../vendor/spw-reader/reader.min.js";

const CLOSER: Record<string, string> = { "[": "]", "{": "}", "(": ")", "<": ">" };
const OPENER: Record<string, string> = { "]": "[", "}": "{", ")": "(", ">": "<" };
const SLOT_OF: Record<string, Exclude<SlotKey, "word">> = { "[": "mode", "{": "body", "(": "scene", "<": "concept" };

/** The marks that may stand after an expression: Spw's operator marks, not letters, digits or braces. */
const POSTFIX = /^[~!?^@&*#$%=+\-.:;|/\\>_`']+$/;

/**
 * The closers a text leaves implied, innermost first, or "" when every pair
 * it opens it closes. Null when a closer meets the wrong opener, or a quote
 * is left open: that is not an open space, it is a different line.
 */
export function impliedClosers(text: string): string | null {
  const stack: string[] = [];
  let quote = "";
  for (const char of text) {
    if (quote) {
      if (char === quote) quote = "";
      continue;
    }
    if (char === '"' || char === "`") quote = char;
    else if (char in CLOSER) stack.push(char);
    else if (char in OPENER) {
      // A > that closes nothing is an arrow's head (->, ~>), not a closer.
      if (char === ">" && stack.at(-1) !== "<") continue;
      if (stack.pop() !== OPENER[char]) return null;
    }
  }
  if (quote) return null;
  return stack.reverse().map(open => CLOSER[open]).join("");
}

export interface OpenForm {
  /** The line with its implied closers written in. */
  closed: string;
  /** What the line leaves implied, innermost first: `]` for `spwashi[29`. */
  closers: string;
  /** The slot left open at the line's own level: mode for `spwashi[`. */
  slot: Exclude<SlotKey, "word">;
  /** Whether nothing is written inside it yet. */
  empty: boolean;
}

/**
 * A line that opens a container and leaves it open, read as open: `spwashi[`
 * is spwashi with an empty mode, `spwashi[29` holds 29 in it. Null for a line
 * the reader reads whole, and for one whose closers would not make it whole.
 */
export function openFormOf(line: string): OpenForm | null {
  const trimmed = line.trim();
  const reading = readLine(trimmed);
  if (!reading.rest.trim() || reading.compound) return null;
  const closers = impliedClosers(trimmed);
  if (!closers) return null;
  const closed = trimmed + closers;
  const whole = readLine(closed);
  if (!whole.whole || whole.compound) return null;
  const last = whole.order.at(-1);
  if (!last || last === "word") return null;
  // The open slot is the one the line opened last at its own level.
  const opener = Object.entries(SLOT_OF).find(([, slot]) => slot === last)?.[0];
  if (!opener || closers.at(-1) !== CLOSER[opener]) return null;
  return { closed, closers, slot: last, empty: !(whole.slots[last]?.text ?? "") };
}

/**
 * Marks written after a whole expression: `?` in `home{a}?`, `~!` in
 * `remember{rain}~!`, `!` in `[]!`. Empty when the rest is not marks alone.
 */
export function postfixMarksOf(rest: string | undefined): string {
  // Glued to the expression: a mark after a space is a word of its own.
  const text = (rest ?? "").trimEnd();
  return text && !/^\s/.test(text) && POSTFIX.test(text) && !text.includes(">") ? text : "";
}

/**
 * A join whose right side is marks alone and touches its left is the left
 * side's postfix marks: `remember{rain}~!` is remember{rain} marked ~ then !,
 * not remember{rain} joined by ~ to a bare !. A spaced join stays a join, and
 * so does one whose left side is itself a join: `a~b~!` is read as it was.
 */
export function isPostfixJoin(compound: { mark: string; right: string; spaced: boolean; leftJoined?: boolean } | null | undefined): boolean {
  if (!compound || compound.spaced || compound.leftJoined) return false;
  return POSTFIX.test(compound.right.trim()) && !/[\p{L}\p{N}]/u.test(compound.right);
}

/** Marks on each side of a word, as the line wrote them. */
export function sidesOf(word: string): { before: string[]; name: string; after: string[] } {
  const { before, name, after } = splitMarks(word);
  return { before: [...before], name, after: [...after] };
}

/**
 * The marks that act on a word, outermost first: the first glued prefix mark
 * acts last (`~!x` is ~(!(x))), and so does the last postfix mark (`x~!` is
 * !(~(x))). A word marked on both sides keeps its prefix marks first.
 */
export function actingMarks(before: readonly string[], after: readonly string[]): string {
  if (before.length) return before.join("");
  return [...after].reverse().join("");
}

/** A word's marks applied as nested calls: `~!x` reads ~(!(x)), `x~!` reads !(~(x)). */
export function nestingOf(word: string): string {
  const { before, name, after } = sidesOf(word);
  if (!name || (!before.length && !after.length)) return word;
  let inner = name;
  for (const mark of [...before].reverse()) inner = `${mark}(${inner})`;
  for (const mark of after) inner = `${mark}(${inner})`;
  return inner;
}

/**
 * What a mark crossing to the other side changes, said in a line: the word,
 * the order its marks act in, and the role the expression takes. A prefix
 * mark makes the name a label the mark operates on; a postfix mark makes the
 * name the subject the mark observes (docs/theory/spw/em-fixity-association.spw).
 */
export function crossingSaid(from: string, to: string): string {
  const now = sidesOf(to);
  const order = nestingOf(from) === nestingOf(to) ? "" : `, ${nestingOf(from)} becomes ${nestingOf(to)}`;
  const role = now.before.length ? `${now.name} is now the label its marks act on`
    : now.after.length ? `${now.name} is now the subject its marks observe`
    : "";
  return `${from} to ${to}${order}${role ? `: ${role}` : ""}`;
}
