// A line's slots, read with the workbench's slot reader (seed's line/, carried
// as the reader build in ../../vendor/spw-reader). Each brace pair names its
// slot wherever it sits (creator, 2026-11-05); a scene or concept may lead the
// word; what no slot reads is kept, so a rewrite never drops a byte. The
// canvas keeps the call shapes it had: slots as strings, a body's parts, and
// an edit that hands its callback the slots and parts of one place in a line.
//
// Workbench relation: harmony. One reader for the canvas, the workbench and
// the pages that load its reader build.
import {
  readLine,
  writeLine,
  joinParts as joinWith,
  type LineChange,
  type SlotKey,
  type SlotReading,
  type Separator,
} from "../../vendor/spw-reader/reader.min.js";
import { sayInNodePanel } from "../../ui/node-panel";

export interface LineSlots {
  charge: string;
  scene: string;
  word: string;
  mode: string;
  body: string;
  concept: string;
  /** Slots written before the word, in order: <person>home, (atlas)home. */
  lead?: Array<"scene" | "concept">;
  /** Every slot in the order the line wrote it. */
  order?: SlotKey[];
  /** What no slot read, kept as written so a rewrite never drops it. */
  rest?: string;
}

const PAIRS = ["mode", "body", "scene", "concept"] as const;

function slotsOf(reading: SlotReading): LineSlots {
  const slots: LineSlots = {
    charge: reading.charge.join("."),
    word: reading.word.text,
    mode: reading.slots.mode?.text ?? "",
    body: reading.slots.body?.text ?? "",
    scene: reading.slots.scene?.text ?? "",
    concept: reading.slots.concept?.text ?? "",
    order: reading.order,
  };
  if (reading.lead.length) slots.lead = reading.lead;
  if (reading.rest) slots.rest = reading.rest;
  return slots;
}

/** One expression's slots; a body may hold whole expressions. A joined line's slots are its sides' (compoundOf). */
export function readLineSlots(line: string): LineSlots {
  return slotsOf(readLine(line.trim()));
}

/** Whether every character of a line was read into a slot. */
export const readsWhole = (line: string): boolean => readLine(line.trim()).whole;

/** A body read as the body of a line, so its parts split as the line's would. */
const bodyReading = (body: string): SlotReading => readLine(`_{${body}}`);

/** The parts of a definition: a sequence (;), a list (,), a movement (~>) or a tight body (.). */
export function partsOf(body: string): string[] {
  return body ? bodyReading(body).parts.map(part => part.text) : [];
}

/** The separator a body's parts were written with: ; , ~> . or none. */
export function separatorOf(body: string): string {
  return body ? bodyReading(body).separator : "";
}

/** Parts in order (. ; ~>) or in common (,): the order of an ordinal body is meaning. */
export const isOrdinal = (separator: string): boolean => separator !== ",";

export function joinParts(parts: string[], separator: string): string {
  return joinWith(parts, separator as Separator);
}

/** One expression's slots composed as a line, in reading order: what led the word still leads it. */
export function writeLineSlots(slots: LineSlots): string {
  const lead = slots.lead ?? [];
  const scene = slots.scene ? `(${slots.scene})` : "";
  const concept = slots.concept ? `<${slots.concept}>` : "";
  return [
    slots.charge ? `${slots.charge} ` : "",
    ...lead.map(slot => (slot === "scene" ? scene : concept)),
    slots.word,
    slots.mode ? `[${slots.mode}]` : "",
    slots.body ? `{${slots.body}}` : "",
    lead.includes("scene") ? "" : scene,
    lead.includes("concept") ? "" : concept,
    slots.rest ?? "",
  ].join("");
}

/**
 * Two lines joined by a mark (~ ^ & @), or null: the last mark outside every
 * brace and quote, so a chain groups to the left (a@b~c is (a@b)~c). A mark
 * joins when it is spaced alike on both sides (a@b, a @ b); one that touches
 * a single side stays with its word (a handle, @name; door~).
 */
export function compoundOf(line: string): { left: string; mark: string; bond: string; right: string; spaced: boolean } | null {
  const { compound, source } = readLine(line.trim());
  if (!compound) return null;
  return {
    left: source.slice(compound.left.start, compound.left.end).trim(),
    mark: compound.mark,
    bond: compound.bond,
    right: source.slice(compound.right.start, compound.right.end).trim(),
    spaced: compound.spaced,
  };
}

/** An anatomy node's place: the path segments after "anatomy". */
export const segmentsOf = (id: unknown): string[] => String(id ?? "").split(":").slice(1);

/**
 * Edit one place in a line, named by an anatomy node's id ("anatomy:part1:word"
 * is the word of the second part). The edit gets the target's role at its own
 * level (word, mode, scene, concept, charge, part<i>, or "" for the expression)
 * with that expression's slots and parts. Only the slots the edit changed are
 * rewritten; every other byte of the line stays as it was written.
 */
export function editLine(
  line: string,
  segments: string[],
  edit: (target: string, slots: LineSlots, parts: string[]) => void,
): string {
  let reading = readLine(line);
  let at = 0;
  for (;;) {
    const step = segments[at];
    const side = reading.compound && (step === "a" || step === "b") ? (step === "a" ? reading.compound.left : reading.compound.right) : null;
    const part = /^part(\d+)$/.exec(step ?? "");
    const nested = part && at < segments.length - 1 ? reading.parts[Number(part[1])]?.reading : null;
    const next = side ?? nested;
    if (!next) break;
    reading = next;
    at += 1;
  }
  // A place read only in part is not rewritten: an edit could reach only the
  // slots that were read, and the rest would lose its place.
  if (reading.rest.trim()) {
    sayInNodePanel(`only part of ${reading.source.slice(reading.start, reading.end).trim()} reads as slots; edit it as text`);
    return line;
  }

  const before = slotsOf(reading);
  const slots: LineSlots = { ...before, lead: before.lead && [...before.lead] };
  const partsBefore = reading.parts.map(each => each.text);
  const parts = [...partsBefore];
  edit(segments[at] ?? "", slots, parts);

  const change: LineChange = { slots: {} };
  if (slots.charge !== before.charge) change.charge = slots.charge || null;
  if (slots.word !== before.word) change.slots!.word = slots.word;
  for (const key of PAIRS) {
    if (slots[key] !== before[key]) change.slots![key] = slots[key] || null;
  }
  // An edit that wrote the body whole keeps it; one that changed its parts
  // has them joined back with the body's own separator, and an emptied body goes.
  const partsChanged = parts.length !== partsBefore.length || parts.some((each, index) => each !== partsBefore[index]);
  if (slots.body === before.body && partsChanged) {
    const kept = parts.filter(each => each !== "");
    if (kept.length) change.parts = kept;
    else change.slots!.body = null;
  }
  return writeLine(reading, change);
}
