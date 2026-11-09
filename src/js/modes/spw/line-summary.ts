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
//   5. and only then is the text cut.
// Every byte not folded stays as written, so a summary still reads as Spw: a
// title box, a held line's row or a still keeps the line's shape where a cut
// at a character count would end it mid-word. Where it is drawn, the title
// attribute and the address keep the whole line.
import { readLine, type SlotReading } from "../../vendor/spw-reader/reader.min.js";

const FOLD = "…";

interface Body {
  depth: number;
  innerStart: number;
  innerEnd: number;
  parts: Array<{ start: number; end: number }>;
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
function bodiesOf(reading: SlotReading, depth = 0, into: Body[] = [], at = 0): Body[] {
  if (reading.compound) {
    bodiesOf(reading.compound.left, depth, into, at);
    bodiesOf(reading.compound.right, depth, into, at);
    return into;
  }
  const body = reading.slots.body;
  if (body && body.innerEnd > body.innerStart) {
    into.push({ depth, innerStart: at + body.innerStart, innerEnd: at + body.innerEnd, parts: reading.parts.map(part => ({ start: at + part.start, end: at + part.end })) });
  }
  for (const part of reading.parts) if (part.reading) bodiesOf(part.reading, depth + 1, into, at);
  const tail = reading.rest ? reading.source.slice(reading.restStart, reading.restStart + reading.rest.length) : "";
  if (tail.trim()) {
    const lead = tail.length - tail.trimStart().length;
    bodiesOf(readLine(tail.trim()), depth, into, at + reading.restStart + lead);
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
  const bodies = bodiesOf(readLine(line.trim()));
  return bodies.length ? Math.max(...bodies.map(body => body.depth)) + 1 : 0;
}

/** The line with every body at `depth` and deeper folded to {…}; depth 0 folds the outermost. */
export function summaryAt(line: string, depth: number): string {
  const text = line.trim();
  return apply(text, bodiesOf(readLine(text)).filter(body => body.depth >= depth).map(fold));
}

/** As much of the line as fits in `budget` characters, folded from the inside out. */
export function summarize(line: string, budget: number): string {
  const text = line.trim();
  if (text.length <= budget) return text;
  const bodies = bodiesOf(readLine(text));
  const deepest = bodies.length ? Math.max(...bodies.map(body => body.depth)) : -1;
  // The deepest bodies fold first.
  for (let depth = deepest; depth >= 1; depth -= 1) {
    const said = apply(text, bodies.filter(body => body.depth >= depth).map(fold));
    if (said.length <= budget) return said;
  }
  // The outermost bodies keep their first parts, each in its own separator, with what they held inside folded.
  const nested = bodies.filter(body => body.depth >= 1).map(fold);
  const outer = bodies.filter(body => body.depth === 0);
  const widest = Math.max(0, ...outer.map(body => body.parts.length));
  for (let keep = widest - 1; keep >= 1; keep -= 1) {
    const tails = outer
      .filter(body => body.parts.length > keep)
      .map(body => ({ start: body.parts[keep - 1].end, end: body.innerEnd, with: `${text.slice(body.parts[keep - 1].end, body.parts[keep].start)}${FOLD}` }));
    const said = apply(text, [...tails, ...nested]);
    if (said.length <= budget) return said;
  }
  // Then each outermost body folds whole, and only then is the text cut.
  const folded = apply(text, outer.map(fold));
  return folded.length <= budget ? folded : `${folded.slice(0, Math.max(0, budget - 1))}${FOLD}`;
}
