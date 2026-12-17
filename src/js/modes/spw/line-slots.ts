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
  pivotsOf,
  splitMarks,
  spokenLine,
  SPOKEN_NAMES_SITE,
  readNumberForm,
  outline,
  roles,
  type LineChange,
  type PivotEntry,
  type SlotKey,
  type SlotReading,
  type Separator,
  type SpokenReading,
} from "../../vendor/spw-reader/reader.min.js";
import { sayInNodePanel } from "../../ui/node-panel";
import { FORM_NAMES, bindingOf, formOf, isContour, isLineForm, type Form } from "./line-forms";
import { isPostfixJoin, openFormOf, postfixMarksOf, type OpenForm } from "./open-forms";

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
  /** A container the line opens and leaves open, its closer implied (open-forms.ts). */
  open?: Pick<OpenForm, "slot" | "closers">;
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
  // An open container is read with its closer implied: spwashi[ is spwashi with its mode open.
  const open = openFormOf(line);
  if (open) return { ...slotsOf(readLine(open.closed)), open: { slot: open.slot, closers: open.closers } };
  const reading = readLine(line.trim());
  // Marks after an expression are its postfix marks, not a join with a bare mark: remember{rain}~!.
  if (reading.compound && isPostfixJoin(compoundSides(reading))) {
    return { ...slotsOf(reading.compound.left), rest: reading.source.slice(reading.compound.left.end) };
  }
  return slotsOf(reading);
}

/** The slots the canvas draws: an open container with nothing in it yet holds …, for what is still to be said. Never written back. */
export function shownSlots(slots: LineSlots): LineSlots {
  const key = slots.open?.slot;
  return key && !slots[key] ? { ...slots, [key]: "…" } : slots;
}

/** Marks written after the whole expression (home{a}?), seated after its word. */
export const trailingMarksOf = (slots: LineSlots): string => postfixMarksOf(slots.rest);

const compoundSides = (reading: SlotReading) => reading.compound && {
  leftJoined: Boolean(reading.compound.left.compound),
  mark: reading.compound.mark,
  spaced: reading.compound.spaced,
  right: reading.source.slice(reading.compound.right.start, reading.compound.right.end),
};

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

/** One expression's slots composed as a line, in reading order: what led stays ahead, and post-word slots follow `slots.order` when supplied. */
export function writeLineSlots(slots: LineSlots): string {
  const lead = slots.lead ?? [];
  const wrap: Record<Exclude<SlotKey, "word">, string> = {
    mode: slots.mode ? `[${slots.mode}]` : "",
    body: slots.body ? `{${slots.body}}` : "",
    scene: slots.scene ? `(${slots.scene})` : "",
    concept: slots.concept ? `<${slots.concept}>` : "",
  };
  const written = new Set<SlotKey>(["word", ...lead]);
  const postOrder: SlotKey[] = [...(slots.order ?? []), "mode", "body", "scene", "concept"];
  // An open container is written as it was: its opener, what it holds, no closer.
  const open = slots.open?.slot;
  if (open) wrap[open] = `${{ mode: "[", body: "{", scene: "(", concept: "<" }[open]}${slots[open]}`;
  const tail: string[] = [];
  for (const key of postOrder) {
    if (key === "word" || written.has(key)) continue;
    written.add(key);
    const piece = wrap[key];
    if (piece) tail.push(piece);
  }
  return [
    slots.charge ? `${slots.charge} ` : "",
    ...lead.map(slot => wrap[slot]),
    slots.word,
    ...tail,
    slots.rest ?? "",
  ].join("");
}

export { splitMarks };

/**
 * Move every mark glued to a name onto its other side, nearest kept nearest.
 * `=foo` becomes `foo=`, and `foo=` becomes `=foo`. A name with marks on both
 * sides stays as written: there is no single side to cross.
 */
export function flipWordMarks(word: string): string {
  const { before, name, after } = splitMarks(word);
  if (!name) return word;
  if (before.length && !after.length) return name + [...before].reverse().join("");
  if (after.length && !before.length) return [...after].reverse().join("") + name;
  return word;
}

/** Validated structural pivots for a line using the workbench's pivot enumerator. */
export function linePivots(line: string): PivotEntry[] {
  return pivotsOf(line.trim());
}

/** Spoken site-vocabulary reading of a line (`SPOKEN_NAMES_SITE`: projection, scope, body, mode). */
export function lineSpoken(line: string): SpokenReading {
  return spokenLine(line.trim(), { names: SPOKEN_NAMES_SITE });
}

export { readNumberForm as lineNumberForm, outline as lineOutline, roles as lineRoles };

/**
 * Two lines joined by a mark (~ ^ & @), or null: the last mark outside every
 * brace and quote, so a chain groups to the left (a@b~c is (a@b)~c). A mark
 * joins when it is spaced alike on both sides (a@b, a @ b); one that touches
 * a single side stays with its word (a handle, @name; door~).
 */
export function compoundOf(line: string): { left: string; mark: string; bond: string; right: string; spaced: boolean; leftStart: number; rightStart: number } | null {
  const trimmed = line.trim();
  const pad = Math.max(0, line.indexOf(trimmed));
  const reading = readLine(trimmed);
  const { compound, source } = reading;
  if (!compound || isPostfixJoin(compoundSides(reading))) return null;
  const rawLeft = source.slice(compound.left.start, compound.left.end);
  const rawRight = source.slice(compound.right.start, compound.right.end);
  const left = rawLeft.trim();
  const right = rawRight.trim();
  return {
    left,
    mark: compound.mark,
    bond: compound.bond,
    right,
    spaced: compound.spaced,
    leftStart: pad + compound.left.start + Math.max(0, rawLeft.indexOf(left)),
    rightStart: pad + compound.right.start + Math.max(0, rawRight.indexOf(right)),
  };
}

/**
 * An edit that reaches a statement the slot reader does not take (a sentence,
 * a number, a set, a dated entry): one thing held alone is renamed whole, and
 * any other change is made as text, in the prompt. An edit that only reads
 * (compositionOf) changes nothing and says nothing.
 */
function editWhole(line: string, form: Form, segments: string[], edit: (target: string, slots: LineSlots, parts: string[]) => void): string {
  if (form.kind === "set" || form.kind === "path") return editItems(line, form, segments, edit);
  const text = line.trim();
  const slots: LineSlots = { charge: "", scene: "", word: text, mode: "", body: "", concept: "" };
  const parts: string[] = [];
  edit(segments.at(-1) ?? "", slots, parts);
  const others = parts.length > 0 || Boolean(slots.charge || PAIRS.some(key => slots[key]));
  if (!others && slots.word === text) return line;
  const whole = !["set", "path", "binding"].includes(form.kind);
  if (whole && !others && segments.length <= 1 && slots.word.trim()) return slots.word.trim();
  sayInNodePanel(`${FORM_NAMES[form.kind]} is edited as text, in the prompt`);
  return line;
}

/**
 * A set's or a path's items, edited as a body's parts are: an item is
 * named item<i> on the canvas and handed to the edit as part<i>. One item
 * renamed, or edited inside, is set back in its place, every other byte as
 * written; items dropped, added or reordered are joined again with the
 * form's own separator. The set's marks and register stay.
 */
function editItems(line: string, form: Extract<Form, { kind: "set" | "path" }>, segments: string[], edit: (target: string, slots: LineSlots, parts: string[]) => void): string {
  // Where each item is written: in order, so each is found after the last.
  const spans: Array<{ start: number; end: number }> = [];
  let cursor = form.kind === "set" ? line.indexOf("[") + 1 : 0;
  for (const item of form.items) {
    const start = line.indexOf(item, cursor);
    spans.push({ start, end: start + item.length });
    cursor = start + item.length;
  }
  const item = /^item(\d+)$/.exec(segments[0] ?? "");
  // Inside one item (a nested expression in a set): edit it by its own form, in place.
  if (item && segments.length > 1) {
    const index = Number(item[1]);
    const span = spans[index];
    if (!span || span.start < 0) return line;
    const edited = editLine(form.items[index], segments.slice(1), edit);
    return edited === form.items[index] ? line : line.slice(0, span.start) + edited + line.slice(span.end);
  }
  const items = [...form.items];
  const slots: LineSlots = { charge: "", scene: "", word: "", mode: "", body: "", concept: "" };
  edit((segments.at(-1) ?? "").replace(/^item(\d+)$/, "part$1"), slots, items);
  if (slots.charge || slots.word || PAIRS.some(key => slots[key])) {
    sayInNodePanel(`${FORM_NAMES[form.kind]} is edited as text, in the prompt`);
    return line;
  }
  const kept = items.map(each => each.trim()).filter(Boolean);
  const same = kept.length === form.items.length && kept.every((each, index) => each === form.items[index]);
  if (same) return line;
  if (!kept.length) {
    sayInNodePanel(`${FORM_NAMES[form.kind]} keeps one item at least; remove it as text, in the prompt`);
    return line;
  }
  // One item renamed in place keeps every other byte; any other change joins the items again.
  const changed = kept.length === form.items.length ? kept.map((each, index) => (each === form.items[index] ? -1 : index)).filter(index => index >= 0) : [];
  if (changed.length === 1 && spans[changed[0]].start >= 0) {
    const span = spans[changed[0]];
    return line.slice(0, span.start) + kept[changed[0]] + line.slice(span.end);
  }
  if (form.kind === "path") return kept.join(form.join === "." ? "." : " ~> ");
  return `${form.marks}[${kept.join(", ")}]${form.register ? `[${form.register}]` : ""}`;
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
  // A name bound to a value (steps = path{…}) is edited in its value, where
  // the canvas lays it out; the name stays as written (line-forms.ts).
  const binding = bindingOf(line);
  if (binding) {
    const value = editLine(binding.value, segments, edit);
    return value === binding.value ? line : binding.head + value;
  }
  const form = formOf(line);
  if (form.kind !== "line" && form.kind !== "header") return editWhole(line, form, segments, edit);
  // An open container is edited with its closer implied. While what it holds
  // is unchanged it stays open; once the edit fills it, it is written closed.
  const open = openFormOf(line);
  if (open) {
    const edited = editLine(open.closed, segments, edit);
    if (edited === open.closed) return line;
    const held = (text: string) => readLineSlots(text)[open.slot];
    const keepsOpen = edited.endsWith(open.closers) && held(edited) === held(open.closed);
    const pad = line.slice(0, line.length - line.trimStart().length);
    return pad + (keepsOpen ? edited.slice(0, -open.closers.length) : edited) + line.slice(line.trimEnd().length);
  }
  let reading = readLine(line);
  // Marks after the expression stay where they are; the edit reaches the expression.
  let at = 0;
  for (;;) {
    const step = segments[at];
    const side = reading.compound && (step === "a" || step === "b") ? (step === "a" ? reading.compound.left : reading.compound.right) : null;
    const part = /^part(\d+)$/.exec(step ?? "");
    const inside = part && at < segments.length - 1 ? reading.parts[Number(part[1])] : null;
    // A part that is not a line as it stands (a binding, a set) is edited by
    // its own form and set back in its place, every other byte as written.
    if (inside && !isLineForm(inside.text)) {
      const edited = editLine(inside.text, segments.slice(at + 1), edit);
      return edited === inside.text ? line : line.slice(0, inside.start) + edited + line.slice(inside.end);
    }
    const nested = inside?.reading ?? null;
    const next = side ?? nested;
    if (!next) break;
    reading = next;
    at += 1;
  }
  // Where the edited expression's postfix marks are written, so a crossing
  // can move them (line-verbs.ts).
  let tailAt = { start: reading.restStart, end: reading.restStart + reading.rest.length };
  if (reading.compound && isPostfixJoin(compoundSides(reading))) {
    tailAt = { start: reading.compound.left.end, end: reading.end };
    reading = reading.compound.left;
  }
  // A place read only in part is not rewritten: an edit could reach only the
  // slots that were read, and the rest would lose its place. A contour is
  // words the operation is about; the edit keeps those bytes and moves the slots.
  const tail = reading.rest.trim();
  if (tail && !isContour(tail) && !postfixMarksOf(reading.rest)) {
    sayInNodePanel(`only part of ${reading.source.slice(reading.start, reading.end).trim()} reads as slots; edit it as text`);
    return line;
  }

  const before = slotsOf(reading);
  const tailText = reading.source.slice(tailAt.start, tailAt.end);
  if (postfixMarksOf(tailText)) before.rest = tailText;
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
  // Postfix marks the edit moved or dropped (a crossing): set the tail as
  // text first, then make the slot changes on that line.
  const tailNow = slots.rest ?? "";
  if (before.rest && postfixMarksOf(before.rest) && tailNow !== before.rest && (!tailNow.trim() || postfixMarksOf(tailNow))) {
    const spacing = before.rest.slice(before.rest.trimEnd().length);
    const retold = line.slice(0, tailAt.start) + tailNow.trimEnd() + spacing + line.slice(tailAt.end);
    const final: LineSlots = { ...slots, rest: undefined };
    return editLine(retold, segments, (_target, again, againParts) => {
      Object.assign(again, final, { rest: again.rest });
      againParts.splice(0, againParts.length, ...parts);
    });
  }
  return writeLine(reading, change);
}
