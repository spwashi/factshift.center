// Forms the slot reader stops short of, read as the writer meant them
// (creator, 2026-12-17). A container opens a space to wonder about, so
// `spwashi[` is spwashi with a mode still open: its closer is implied and
// what goes inside is not written yet. Marks written after an expression
// (`home{a}?`, `remember{rain}~!`) are its postfix marks, not text the
// reader left over or a join with an empty line. A mark that crosses to the
// other side of its word changes what it does: glued prefix marks bind right
// to left, postfix marks left to right (docs/learn/perspective-and-form.md),
// so `~!x` is ~(!(x)) and `x~!` is !(~(x)). Marks stacked before a word are
// its own as well, and readLine here says so (?^wonder); every module that
// lays out, paints or edits a line reads it with this one.
//
// This module reads only; line-slots.ts and line-anatomy.ts draw and edit with it.
// It imports nothing but the reader build, so the tests can load it alone.
//
// Workbench relation: bridge. The reader keeps an unclosed opener as rest
// (release 2026.12.13); workbench PR #4 reports it as a hole, which this can
// use once a release with holes is vendored.
import { readLine as readSlots, splitMarks, type SlotKey, type SlotReading } from "../../vendor/spw-reader/reader.min.js";

const CLOSER: Record<string, string> = { "[": "]", "{": "}", "(": ")", "<": ">" };
const OPENER: Record<string, string> = { "]": "[", "}": "{", ")": "(", ">": "<" };
const SLOT_OF: Record<string, Exclude<SlotKey, "word">> = { "[": "mode", "{": "body", "(": "scene", "<": "concept" };

/** The marks that may stand after an expression: Spw's operator marks, not letters, digits or braces. */
const POSTFIX = /^[~!?^@&*#$%=+\-.:;|/\\>_`']+$/;

// Laying a line out asks for each part again at every level it is drawn at, so
// the last readings are kept by their text. A reading is never changed in place.
const KEPT = 800;
const kept = new Map<string, SlotReading>();

/**
 * A line as the reader reads it, with a word's own marks kept on the word. The
 * reader joins at the last ~ ^ & @ outside every brace, so it takes `?^wonder`
 * for a bare ? joined to wonder. Marks that touch the word after them are that
 * word's: wonder, marked ^ and then ?. A spaced one (`? ^ wonder`) stays a join.
 */
export function readLine(line: string): SlotReading {
  const known = kept.get(line);
  if (known) return known;
  const reading = keepMarks(readSlots(line));
  if (kept.size >= KEPT) kept.clear();
  kept.set(line, reading);
  return reading;
}

function keepMarks(reading: SlotReading): SlotReading {
  const parts = reading.parts.map(part => {
    const inner = part.reading && keepMarks(part.reading);
    return inner === part.reading ? part : { ...part, reading: inner };
  });
  const own = parts.some((part, index) => part !== reading.parts[index]) ? { ...reading, parts } : reading;
  const { compound, source } = reading;
  if (!compound) return own;
  const left = keepMarks(compound.left);
  const right = keepMarks(compound.right);
  const { start } = compound.left;
  const stacked = splitMarks(source.slice(start, compound.right.start));
  if (!compound.spaced && stacked.before.length && !stacked.name && !stacked.after.length && right.word.text && !right.compound && !right.lead.length && !right.charge.length) {
    return { ...right, start, word: { ...right.word, text: source.slice(start, right.word.end), start, innerStart: start } };
  }
  // The same after a join: in a @ ~&home the ~ and the & are both home's, and the @ is what joins.
  const before = left.compound;
  if (!compound.spaced && before && right.word.text && !right.compound && !right.lead.length && !right.charge.length) {
    const from = before.right.start + (source.slice(before.right.start, compound.right.start).length - source.slice(before.right.start, compound.right.start).trimStart().length);
    const own = splitMarks(source.slice(from, compound.right.start));
    if (own.before.length && !own.name && !own.after.length) {
      const joined = { ...right, start: from, word: { ...right.word, text: source.slice(from, right.word.end), start: from, innerStart: from } };
      return { ...reading, parts, compound: { ...before, right: joined } };
    }
  }
  return left === compound.left && right === compound.right ? own : { ...own, compound: { ...compound, left, right } };
}

/**
 * The closers a text leaves implied, innermost first, or "" when every pair
 * it opens it closes. Null when a closer meets the wrong opener, or a quote
 * is left open: that is not an open space, it is a different line.
 */
export function impliedClosers(text: string): string | null {
  const stack: string[] = [];
  let quote = "";
  for (let at = 0; at < text.length; at += 1) {
    const char = text[at];
    const next = text[at + 1] ?? "";
    const prev = text[at - 1] ?? "";
    if (quote) {
      if (char === "\\") at += 1;
      else if (char === quote) quote = "";
      continue;
    }
    if (char === "/" && next === "/") {
      const nl = text.indexOf("\n", at + 2);
      if (nl < 0) break;
      at = nl;
      continue;
    }
    if (char === "#" && (next === " " || next === "\t" || next === "\n" || next === "") && (at === 0 || /\s/.test(prev))) {
      const nl = text.indexOf("\n", at + 1);
      if (nl < 0) break;
      at = nl;
      continue;
    }
    if (char === '"' || char === "`") quote = char;
    else if (char === "<" && (next === "~" || next === "-")) {
      // Arrow tail (<~, <-, <->), not an open concept brace.
      at += 1;
    } else if (char in CLOSER) stack.push(char);
    else if (char in OPENER) {
      // A > that closes nothing is an arrow's head (->, ~>, #>, >>), not a closer.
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
