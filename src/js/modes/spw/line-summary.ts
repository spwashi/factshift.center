// A fractal summary of a line: the same line, said at less depth. A body
// nested past a depth is written {…}, so the heads stay and what they hold
// folds, the way the canvas folds a body to its braces (brace-folds.ts), in
// text. Each depth's summary has the shape of the whole, a level shorter.
//
// summarize(line, budget) says as much as fits in `budget` characters:
//   1. the line, if it fits;
//   2. the deepest bodies folded first, one depth at a time, so the heads of
//      every nested expression stay readable longest;
//   3. then the outermost body keeps its first parts and an ellipsis, in its
//      own separator (garden{seed, water, …});
//   4. then the outermost body folds whole (garden[care]{…}(atlas));
//   5. then a fold drops the spaces around it ({ … } to {…}), and a slot the
//      word wears, its [ ] or its ( ), says {…} too: the one that leaves the
//      most standing first (garden[careful_observation]{…}(…));
//   6. and only then is the text cut, after a whole word where it can be,
//      every bracket it leaves open closed again (garden[care]{ seed, …}).
// Statements written side by side in a body (#[episode]{ ~[scene]{…}
// ![change]{…} }) count as its parts, so step 3 keeps the first of them.
// Every byte not folded stays as written, so a summary still reads as Spw: a
// title box, a held line's row or a still keeps the line's shape where a cut
// at a character count would end it mid-word. Where it is drawn, the title
// attribute and the address keep the whole line.
import { readLine } from "./open-forms.ts";
import type { SlotReading } from "../../vendor/spw-reader/reader.min.js";

const FOLD = "…";
// How many tails one summary may re-read as siblings. A tail is read again
// only when the read moves on, and never more than this many times, so a
// statement the reader cannot advance (word { more) or a long run of quoted
// values costs a bounded number of reads instead of recursing until the
// stack gives out (found by reading every statement of the workbench's and
// this site's .spw files, 2026-11-09: 2,258 statements had overflowed).
const MOST_TAILS = 64;

/** The slot reader's reading, or null where it cannot read the text at all. */
function readOrNull(text: string): SlotReading | null {
  try {
    return readLine(text);
  } catch {
    return null;
  }
}

const deepestOf = (bodies: Body[]): number => bodies.reduce((most, body) => Math.max(most, body.depth), -1);

type Span = { start: number; end: number };

interface Body {
  depth: number;
  innerStart: number;
  innerEnd: number;
  parts: Span[];
}

/**
 * A part as the statements written in it: one, or several side by side
 * (~[scene]{…} ![change]{…}), which the slot reader reads as one part and a
 * tail. Each tail is read once, no more than MOST_TAILS times in all.
 */
function statementsOf(part: { start: number; end: number; reading?: SlotReading | null }, at: number, budget: { tails: number }): Span[] {
  const spans: Span[] = [];
  let start = at + part.start;
  let base = at;
  let reading = part.reading ?? null;
  while (reading && budget.tails > 0) {
    const tail = reading.rest ? reading.source.slice(reading.restStart, reading.restStart + reading.rest.length) : "";
    const trimmed = tail.trim();
    if (!trimmed) break;
    budget.tails -= 1;
    const next = readOrNull(trimmed);
    if (!next || next.rest.trim().length >= trimmed.length) break;
    spans.push({ start, end: base + reading.restStart });
    base = base + reading.restStart + (tail.length - tail.trimStart().length);
    start = base;
    reading = next;
  }
  spans.push({ start, end: at + part.end });
  return spans;
}

/**
 * Every body in a reading, with how deep it sits: the outermost at 0, a body
 * in one of its parts at 1. Spans are the reading's own, shifted by `at`
 * when the reading is of a tail cut from a longer line.
 *
 * Statements written side by side with only spaces between them, as a
 * commit's #[episode]{ ~[scene]{…} ![change]{…} *[verify]{…} } writes them,
 * are one part and an unread tail to the slot reader, which joins parts by
 * , ; . and ~> only. A person reads them as siblings, so the tail is read as
 * the statements that follow, at the same depth, and folds the same way.
 */
function bodiesOf(reading: SlotReading, depth = 0, into: Body[] = [], at = 0, budget = { tails: MOST_TAILS }): Body[] {
  if (reading.compound) {
    bodiesOf(reading.compound.left, depth, into, at, budget);
    bodiesOf(reading.compound.right, depth, into, at, budget);
    return into;
  }
  const body = reading.slots.body;
  if (body && body.innerEnd > body.innerStart) {
    const statements = { tails: MOST_TAILS };
    into.push({ depth, innerStart: at + body.innerStart, innerEnd: at + body.innerEnd, parts: reading.parts.flatMap(part => statementsOf(part, at, statements)) });
  }
  for (const part of reading.parts) if (part.reading) bodiesOf(part.reading, depth + 1, into, at, budget);
  const tail = reading.rest ? reading.source.slice(reading.restStart, reading.restStart + reading.rest.length) : "";
  const trimmed = tail.trim();
  if (trimmed && budget.tails > 0) {
    budget.tails -= 1;
    const next = readOrNull(trimmed);
    // Only a read that moves on: a tail the reader cannot advance stays as written.
    if (next && next.rest.trim().length < trimmed.length) {
      const lead = tail.length - tail.trimStart().length;
      bodiesOf(next, depth, into, at + reading.restStart + lead, budget);
    }
  }
  return into;
}

type Cut = { start: number; end: number; with: string };

/** Replace each span, the outermost first; a span inside one already replaced is gone with it. */
function apply(text: string, cuts: Cut[]): string {
  const kept: Cut[] = [];
  for (const cut of [...cuts].sort((a, b) => a.start - b.start || b.end - a.end)) {
    const last = kept.at(-1);
    if (last && cut.start >= last.start && cut.end <= last.end) continue;
    kept.push(cut);
  }
  let out = text;
  for (const cut of kept.reverse()) out = out.slice(0, cut.start) + cut.with + out.slice(cut.end);
  return out;
}

const fold = (body: Body): Cut => ({ start: body.innerStart, end: body.innerEnd, with: FOLD });

/** How many depths a line nests: 0 with no body, 1 with a body of plain parts, 2 with a body inside a body. */
export function depthOf(line: string): number {
  const reading = readOrNull(line.trim());
  return reading ? deepestOf(bodiesOf(reading)) + 1 : 0;
}

/** The line with every body at `depth` and deeper folded to {…}; depth 0 folds the outermost. */
export function summaryAt(line: string, depth: number): string {
  const text = line.trim();
  const reading = readOrNull(text);
  return reading ? apply(text, bodiesOf(reading).filter(body => body.depth >= depth).map(fold)) : text;
}

/** Each fold without the spaces around it: { … } to {…}. */
const tight = (said: string): string => said.replace(/([{[(])\s+…\s+([}\])])/g, `$1${FOLD}$2`);

const CLOSES: Record<string, string> = { "{": "}", "[": "]", "(": ")" };
const isWordChar = (ch: string | undefined): boolean => Boolean(ch && /[\p{L}\p{N}_]/u.test(ch));

/**
 * The text cut to `budget`, after a whole word where it can be, with every
 * bracket and quote the cut leaves open closed again: garden[care]{ seed, …}.
 */
export function closedCut(text: string, budget: number): string {
  if (text.length <= budget) return text;
  if (budget <= 1) return budget === 1 ? FOLD : "";
  for (const atWord of [true, false]) {
    for (let end = Math.min(text.length - 1, budget - 1); end > 0; end -= 1) {
      if (atWord && isWordChar(text[end - 1]) && isWordChar(text[end])) continue;
      const head = text.slice(0, end).trimEnd();
      if (!head) continue;
      const open: string[] = [];
      for (const ch of head) {
        if (open.at(-1) === ch) open.pop();
        else if (CLOSES[ch]) open.push(CLOSES[ch]);
        else if (ch === '"' || ch === "`") open.push(ch);
      }
      const said = `${head.replace(/[\s,;]+$/, "")}${FOLD}${open.reverse().join("")}`;
      if (said.length <= budget) return said;
    }
  }
  return `${text.slice(0, budget - 1)}${FOLD}`;
}

/** As much of the line as fits in `budget` characters, folded from the inside out. */
export function summarize(line: string, budget: number): string {
  const text = line.trim();
  if (text.length <= budget) return text;
  const reading = readOrNull(text);
  if (!reading) return closedCut(text, budget);
  const fits = (said: string): string | null => (said.length <= budget ? said : tight(said).length <= budget ? tight(said) : null);
  const bodies = bodiesOf(reading);
  const deepest = deepestOf(bodies);
  // The deepest bodies fold first.
  for (let depth = deepest; depth >= 1; depth -= 1) {
    const said = fits(apply(text, bodies.filter(body => body.depth >= depth).map(fold)));
    if (said) return said;
  }
  // The outermost bodies keep their first parts, each in its own separator, with what they held inside folded.
  const nested = bodies.filter(body => body.depth >= 1).map(fold);
  const outer = bodies.filter(body => body.depth === 0);
  // A kept part costs at least two characters, so no more than half the budget can be kept.
  const widest = Math.min(outer.reduce((most, body) => Math.max(most, body.parts.length), 0), Math.ceil(budget / 2) + 1);
  for (let keep = widest - 1; keep >= 1; keep -= 1) {
    const tails = outer
      .filter(body => body.parts.length > keep)
      .map(body => ({ start: body.parts[keep - 1].end, end: body.innerEnd, with: `${text.slice(body.parts[keep - 1].end, body.parts[keep].start)}${FOLD}` }));
    const said = fits(apply(text, [...tails, ...nested]));
    if (said) return said;
  }
  // Then each outermost body folds whole.
  const outerFolds = outer.map(fold);
  const folded = apply(text, outerFolds);
  const whole = fits(folded);
  if (whole) return whole;
  // Then the slots the word wears ([ ], ( ), < >) fold too: one, the one that
  // leaves the most standing, or all of them.
  const slots = reading.compound
    ? []
    : Object.entries(reading.slots)
        .filter(([key, span]) => key !== "body" && span && span.innerEnd > span.innerStart)
        .map(([, span]) => ({ start: span!.innerStart, end: span!.innerEnd, with: FOLD }));
  const each = slots
    .map(slot => fits(apply(text, [...outerFolds, slot])))
    .filter((said): said is string => Boolean(said))
    .sort((a, b) => b.length - a.length);
  if (each[0]) return each[0];
  const bare = tight(apply(text, [...outerFolds, ...slots]));
  // And only then is the text cut.
  return closedCut(bare.length <= budget ? bare : tight(folded), budget);
}
