// A line's shape: what it writes with its words taken out. ~soup[warm]{beans,
// salt}<food> is ~·[]{,}<>: a word marked ~, a lens, a body joined by commas,
// and a concept. Two lines share a shape when they share the mark, the slots
// in the order written, and the body's join; how many parts the body holds,
// and what nests in them, is the shape as written (~·[]{·, ·}<>). The map tool
// reads every node's line this way, so "like this" can find the lines built
// alike, not only the ones that share a word (TOOLS.md, map and filter).
//
// What a slot holds is compared by the workbench's slot hash (slotHash), so
// [warm] and [warm ] are one lens. The hash's vector is not a distance: two
// unequal slots hash far apart or near by chance, so likeness is said in
// words (what is shared, what differs), never scored.
import { readAt, slotHash, type SlotKey, type SlotReading } from "../../vendor/spw-reader/reader.min.js";

const MARKS = /^[~?!*.^#@&=%$]+/;
const PAIRS = { mode: "[]", body: "{}", scene: "()", concept: "<>" } as const;
type Pair = keyof typeof PAIRS;
type HeldSlot = "mode" | "scene" | "concept";
const HELD_SLOTS: readonly HeldSlot[] = ["mode", "concept", "scene"];

export type Path = Array<"a" | "b" | number>;

export type Shape = {
  /** The operator mark in front of the word, or "". */
  mark: string;
  /** The slots in the order the line writes them, the word among them. */
  slots: SlotKey[];
  /** The body's join: , ; ~> . or "" for one part. */
  join: string;
  parts: number;
  /** Parts that are lines of their own, and how deep the deepest nests. */
  nested: number;
  depth: number;
  /** The mark joining two lines (~ ^ & @), or "". */
  bond: string;
  /** The shared shape: ~·[]{,}<>. */
  kind: string;
  /** The shape as written, parts and nesting and all: ~·[]{·, ·}<>. */
  form: string;
  /** What the lens, scene and concept hold, as the slot hash's component. */
  held: Partial<Record<HeldSlot, string>>;
  /** The same, as written, for the words. */
  text: Partial<Record<HeldSlot, string>>;
};

const isLine = (reading: SlotReading): boolean =>
  Boolean(reading.compound) || Object.keys(reading.slots).length > 0;

function skeleton(reading: SlotReading, written: boolean): string {
  if (reading.compound) {
    const { left, right, mark, spaced } = reading.compound;
    const gap = spaced ? " " : "";
    return `${skeleton(left, written)}${gap}${mark}${gap}${skeleton(right, written)}`;
  }
  const mark = reading.word.text.match(MARKS)?.[0] ?? "";
  const word = reading.word.text.slice(mark.length) ? "·" : "";
  let out = "";
  for (const key of reading.order) {
    if (key === "word") out += mark + word;
    else if (key === "body") out += `{${written ? bodyForm(reading) : reading.separator}}`;
    else out += PAIRS[key as Pair];
  }
  // A word with no slot is its mark and its word; a bare mark is itself.
  return out || mark + word;
}

function bodyForm(reading: SlotReading): string {
  const join = reading.separator === "," || reading.separator === ";" ? `${reading.separator} `
    : reading.separator === "~>" ? " ~> "
    : reading.separator;
  return reading.parts.map(part => skeleton(part.reading, true)).join(join);
}

function depthOf(reading: SlotReading): number {
  if (reading.compound) return Math.max(depthOf(reading.compound.left), depthOf(reading.compound.right));
  const inner = reading.parts.filter(part => isLine(part.reading));
  return inner.length ? 1 + Math.max(...inner.map(part => depthOf(part.reading))) : 0;
}

export function shapeOf(reading: SlotReading): Shape {
  const hash = reading.compound ? null : slotHash(reading);
  const held: Shape["held"] = {};
  const text: Shape["text"] = {};
  for (const slot of HELD_SLOTS) {
    const span = reading.slots[slot];
    if (!span || !hash?.components[slot]) continue;
    held[slot] = hash.components[slot] as string;
    text[slot] = span.text;
  }
  return {
    mark: reading.compound ? "" : reading.word.text.match(MARKS)?.[0] ?? "",
    slots: reading.order,
    join: reading.slots.body ? reading.separator : "",
    parts: reading.parts.length,
    nested: reading.parts.filter(part => isLine(part.reading)).length,
    depth: depthOf(reading),
    bond: reading.compound?.mark ?? "",
    kind: skeleton(reading, false),
    form: skeleton(reading, true),
    held,
    text,
  };
}

/** The line at a place in a held line, with its own text and where it stands. */
export function lineAt(held: string, path: Path): { text: string; reading: SlotReading } | null {
  const reading = readAt(held, path);
  if (!reading) return null;
  return { text: held.slice(reading.start, reading.end), reading };
}

/**
 * Where an anatomy node stands in its line: its expression's path (the word of
 * a nested line, or a plain part), or null for a slot's own node (a concept,
 * a scene, a charge). anatomy:part2:word is the third part's line.
 */
export function pathOfAnatomy(id: string): Path | null {
  const segments = id.split(":").slice(1);
  if (segments[segments.length - 1] === "word") segments.pop();
  else if (!/^part\d+$/.test(segments[segments.length - 1] ?? "")) return null;
  const path: Path = [];
  for (const segment of segments) {
    if (segment === "a" || segment === "b") path.push(segment);
    else if (/^part\d+$/.test(segment)) path.push(Number(segment.slice(4)));
    else return null;
  }
  return path;
}

const glyph = (slot: SlotKey): string => (slot === "word" ? "·" : PAIRS[slot as Pair]);

/** What another line's shape does not share with this one's, in words: "! not ~", "no <>", "{;} not {,}". */
export function differences(seed: Shape, other: Shape): string[] {
  const said: string[] = [];
  if (seed.bond !== other.bond) said.push(other.bond ? `joined by ${other.bond}` : "not joined");
  if (seed.mark !== other.mark) said.push(other.mark ? (seed.mark ? `${other.mark} not ${seed.mark}` : `marked ${other.mark}`) : "no mark");
  const has = new Set(other.slots);
  const had = new Set(seed.slots);
  for (const slot of seed.slots) if (!has.has(slot) && slot !== "word") said.push(`no ${glyph(slot)}`);
  for (const slot of other.slots) if (!had.has(slot) && slot !== "word") said.push(`with ${glyph(slot)}`);
  if (had.has("word") !== has.has("word")) said.push(has.has("word") ? "with a word" : "no word");
  if (had.has("body") && has.has("body") && seed.join !== other.join) said.push(`{${other.join}} not {${seed.join}}`);
  const sameSet = seed.slots.length === other.slots.length && seed.slots.every(slot => has.has(slot));
  if (sameSet && seed.slots.join() !== other.slots.join()) said.push("in another order");
  return said;
}

/** How a line's shape as written parts from another of its kind: "3 parts", "nests a line". */
export function formDifference(seed: Shape, other: Shape): string {
  if (other.depth !== seed.depth) {
    return other.depth > seed.depth ? `nests ${other.depth > 1 ? "deeper" : "a line"}` : other.depth ? "nests less" : "nests none";
  }
  if (other.parts !== seed.parts) return `${other.parts} part${other.parts === 1 ? "" : "s"}`;
  return "nested otherwise";
}

/** The slots whose content the others hold too, as written: [warm], <food>. */
export function sharedHolding(seed: Shape, others: Shape[]): Array<{ said: string; count: number }> {
  const shared: Array<{ said: string; count: number }> = [];
  for (const slot of HELD_SLOTS) {
    const component = seed.held[slot];
    if (!component) continue;
    const count = others.filter(other => other.held[slot] === component).length;
    if (count) shared.push({ said: `${PAIRS[slot][0]}${seed.text[slot]}${PAIRS[slot][1]}`, count });
  }
  return shared;
}
