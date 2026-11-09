// Two expressions compared by their readings: what turns one into the other,
// said as the operations an editor would make on the slots (a slot added,
// taken out or changed; a mark changed; a body's parts kept, added, taken out
// or moved, its join changed). The relation between two lines is read as
// what would act on one to make the other, so a comparison can also be
// applied a slot at a time (spw-compare.ts).
//
// A binding compares its name and then its value, as the canvas draws it
// (line-forms.ts). Lines the slot reader does not take as one expression (a
// join, a set, a sentence) compare whole, with their shapes beside them.
import { readLine } from "../../vendor/spw-reader/reader.min.js";
import { FORM_NAMES, bindingOf, formOf } from "./line-forms";
import { shapeOf } from "../mapfilter/shape";

export type SlotName = "name" | "mark" | "word" | "mode" | "body" | "scene" | "concept" | "line";
export type Op = "same" | "changed" | "added" | "removed";

export interface SlotChange {
  slot: SlotName;
  /** The reference's text for the slot, and the held line's. */
  from: string;
  to: string;
  op: Op;
}

export interface PartsChange {
  join: [string, string];
  kept: string[];
  added: string[];
  removed: string[];
  /** The parts both hold sit in another order. */
  moved: boolean;
}

export interface LineCompare {
  slots: SlotChange[];
  parts: PartsChange | null;
  shapes: [string, string];
  /** How many slots differ (a body counts once). */
  differ: number;
  /** Both lines read as one expression each, so their slots line up. */
  aligned: boolean;
}

/** The order slots are compared in, whatever order each line writes them. */
export const SLOT_ORDER: readonly SlotName[] = ["name", "mark", "word", "mode", "body", "scene", "concept", "line"];

/** How a slot is named beside a comparison: its pair, or what it is. */
export const SLOT_SIGN: Record<SlotName, string> = {
  name: "name",
  mark: "mark",
  word: "word",
  mode: "[ ]",
  body: "{ }",
  scene: "( )",
  concept: "< >",
  line: "line",
};

const MARKS = /^[~?!*.^#@&=%$]+/;

interface Side {
  name: string;
  mark: string;
  word: string;
  mode: string;
  body: string;
  scene: string;
  concept: string;
  parts: string[];
  join: string;
  shape: string;
  /** Read as one expression; else compared whole. */
  aligned: boolean;
  text: string;
}

function sideOf(line: string): Side {
  const text = line.trim();
  const binding = bindingOf(text);
  const value = binding ? binding.value.trim() : text;
  const name = binding ? `${binding.marks}${binding.name} ${binding.op}` : "";
  const form = formOf(value);
  const reading = readLine(value);
  const aligned = form.kind === "line" && !reading.compound && !reading.rest.trim();
  const shape = form.kind === "line" ? shapeOf(reading).kind : FORM_NAMES[form.kind];
  if (!aligned) return { name, mark: "", word: "", mode: "", body: "", scene: "", concept: "", parts: [], join: "", shape, aligned, text: value };
  const word = reading.word.text;
  const mark = word.startsWith("#>") ? "#>" : (word.match(MARKS)?.[0] ?? "");
  return {
    name,
    mark,
    word: word.slice(mark.length),
    mode: reading.slots.mode?.text ?? "",
    body: reading.slots.body?.text ?? "",
    scene: reading.slots.scene?.text ?? "",
    concept: reading.slots.concept?.text ?? "",
    parts: reading.parts.map(part => part.text.trim()),
    join: reading.separator,
    shape,
    aligned,
    text: value,
  };
}

const opOf = (from: string, to: string): Op | null =>
  !from && !to ? null : from === to ? "same" : !from ? "added" : !to ? "removed" : "changed";

/** Parts as a multiset: what both hold, what only the held line holds, what only the reference holds. */
function partsOf(from: Side, to: Side): PartsChange | null {
  if (!from.body && !to.body) return null;
  const left = [...from.parts];
  const kept: string[] = [];
  const added: string[] = [];
  for (const part of to.parts) {
    const at = left.indexOf(part);
    if (at >= 0) {
      kept.push(part);
      left.splice(at, 1);
    } else added.push(part);
  }
  const order = (parts: string[]) => parts.filter(part => kept.includes(part));
  const moved = order(from.parts).join("\u0000") !== order(to.parts).join("\u0000");
  return { join: [from.join, to.join], kept, added, removed: left, moved };
}

/** The reference (from) against the held line (to). */
export function compareLines(fromLine: string, toLine: string): LineCompare {
  const from = sideOf(fromLine);
  const to = sideOf(toLine);
  const aligned = from.aligned && to.aligned;
  const slots: SlotChange[] = [];
  const push = (slot: SlotName, a: string, b: string) => {
    const op = opOf(a, b);
    if (op) slots.push({ slot, from: a, to: b, op });
  };
  push("name", from.name, to.name);
  if (aligned) {
    push("mark", from.mark, to.mark);
    push("word", from.word, to.word);
    push("mode", from.mode, to.mode);
    push("body", from.body, to.body);
    push("scene", from.scene, to.scene);
    push("concept", from.concept, to.concept);
  } else {
    push("line", from.text, to.text);
  }
  return {
    slots,
    parts: aligned ? partsOf(from, to) : null,
    shapes: [from.shape, to.shape],
    differ: slots.filter(change => change.op !== "same").length,
    aligned,
  };
}

/** The comparison in a few words: whether the two are built alike, and how many slots differ. */
export function sayCompare(compare: LineCompare): string {
  const [a, b] = compare.shapes;
  const built = a === b ? `built alike, ${a}` : `${a} → ${b}`;
  if (!compare.differ) return `the same reading · ${built}`;
  const of = compare.slots.length;
  return `${compare.differ} of ${of} slot${of === 1 ? "" : "s"} differ · ${built}`;
}
