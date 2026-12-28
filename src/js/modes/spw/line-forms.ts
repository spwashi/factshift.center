// What a statement is before it is a line. The canvas reads a line by its
// slots (line-slots.ts), and a .spw file writes statements around its lines:
// spw.quest's examples and builds, and the caches and plans a repository keeps,
// are mostly these. Each form has a handler in line-anatomy.ts; what is none
// of them is a line, and the slot reader takes it.
//
//   binding     a name bound to a value: steps = path{…}, ~#expect: `…`,
//               @broader: ~"./control.spw". The value is read as its own form.
//   prose       a sentence: `a ring keeps its edge`, "list what each loop
//               reads", or several plain words (her coat on the chair).
//   scalar      a number or a measure: 0.7, 84, 45rem.
//   set         marks with a bracket of items: #[`a`, `b`][reg=set],
//               $%[ring.reads, pill.reads, neither].
//   path        a walk at the top of a statement: home ~> topics; a flow
//               between what it connects, x -> y; or access read left to
//               right, each step inside the one before: spwashi[29].count.
//   entry       a dated entry in a stream: >>[2026-11-06 09:10] try — …
//   reference   another file, or a place in one: ~"./chip.spw#ground".
//   header      a file's frame: #>lab_notebook.
//   tags        a file's or a block's tags: #:log #!components.
//
// Workbench relation: harmony. The forms are the workbench's file dialect,
// read at the canvas's grain: enough to draw a statement, never a second parser.
import { readLine } from "./open-forms.ts";
import { readLineGroups, readNumberForm } from "../../vendor/spw-reader/reader.min.js";

export type Form =
  | { kind: "line" }
  | { kind: "binding"; head: string; marks: string; name: string; op: "=" | ":"; value: string }
  | { kind: "prose"; text: string; quoted: boolean }
  | { kind: "scalar"; text: string }
  | { kind: "set"; marks: string; items: string[]; register: string }
  | { kind: "path"; items: string[]; join?: "~>" | "." | "->" | "," | ";" }
  | { kind: "entry"; stamp: string; verb: string; text: string }
  | { kind: "reference"; mark: string; target: string }
  | { kind: "header"; name: string }
  | { kind: "tags"; tags: string[] };

export type FormKind = Form["kind"];

const MARKS = "~?!*.^#@&=%$";
const MARK_RUN = /^[~?!*.^#@&=%$]*/;
// name = value, name: value. A mark may lead the name (~#expect:, @broader:);
// = is not == or =>, and : is followed by a space, so a:b stays one word.
const BINDING = /^([~?!*.^#@&=%$]*)([A-Za-z_À-￿][\w.\-À-￿]*)(\s*=(?![=>])\s*|:\s+)(?=\S)/u;
const QUOTED = /^(`[^`]*`|"[^"]*")$/;
const ENTRY = /^>>\[([^\]]*)\]\s*([\s\S]*)$/;
const VERB = /^([\w-]+)\s+[—–-]\s+([\s\S]+)$/;
const SET = /^([~?!*.^#@&=%$]*)\[([\s\S]*?)\](?:\[([^\]]*)\])?$/;
const REFERENCE = /^([~@^&]?)"([^"]+)"$/;
const LOOKS_LIKE_FILE = /^(\.{0,2}\/|https?:|[\w.-]+\.spw\b|#)/;

const PAIRS = "{}[]()<>";

/**
 * The pairs still open after this character, outermost first. A > closes only
 * a <: the head of an arrow inside a body (cut{rough ~> fine ~> locked}) closes
 * nothing, or the second arrow would read as standing outside the braces.
 */
function openAfter(open: string, char: string): string {
  const at = PAIRS.indexOf(char);
  if (at < 0) return open;
  if (at % 2 === 0) return open + char;
  return char !== ">" || open.endsWith("<") ? open.slice(0, -1) : open;
}

/** Items at the top of a list: split on `sep` outside quotes and pairs. */
export function splitTop(text: string, sep = ","): string[] {
  const items: string[] = [];
  let open = "";
  let quote = "";
  let start = 0;
  for (let at = 0; at < text.length; at++) {
    const char = text[at];
    if (quote) {
      if (char === quote) quote = "";
      continue;
    }
    if (char === "`" || char === '"') quote = char;
    else if (PAIRS.includes(char)) open = openAfter(open, char);
    else if (!open && text.startsWith(sep, at)) {
      items.push(text.slice(start, at));
      start = at + sep.length;
      at += sep.length - 1;
    }
  }
  items.push(text.slice(start));
  return items.map(item => item.trim()).filter(Boolean);
}

/** Stages joined by a tight top-level dot ({a}.{b}, (m){u}.<atlas>), never across whitespace. */
function splitTightDot(text: string): string[] {
  const items: string[] = [];
  let open = "";
  let quote = "";
  let start = 0;
  for (let at = 0; at < text.length; at++) {
    const char = text[at];
    if (quote) {
      if (char === quote) quote = "";
      continue;
    }
    if (char === "`" || char === '"') quote = char;
    else if (PAIRS.includes(char)) open = openAfter(open, char);
    else if (!open && char === "." && at > 0 && at + 1 < text.length && !/\s/.test(text[at - 1]) && !/\s/.test(text[at + 1])) {
      items.push(text.slice(start, at));
      start = at + 1;
    }
  }
  items.push(text.slice(start));
  return items.map(item => item.trim()).filter(Boolean);
}

/**
 * Steps of a flow joined by a top-level -> (x -> y, =seed{rain} -> ~ -> !),
 * never inside a pair or a quote, and never the -> of <-> or -->.
 */
export function splitArrows(text: string): string[] {
  const items: string[] = [];
  let open = "";
  let quote = "";
  let start = 0;
  for (let at = 0; at < text.length; at++) {
    const char = text[at];
    if (quote) {
      if (char === quote) quote = "";
      continue;
    }
    if (char === "`" || char === '"') quote = char;
    else if (char === "-" && text[at + 1] === ">" && !open && !"<-".includes(text[at - 1] ?? "")) {
      items.push(text.slice(start, at));
      start = at + 2;
      at++;
    } else if (PAIRS.includes(char)) open = openAfter(open, char);
  }
  items.push(text.slice(start));
  return items.map(item => item.trim());
}

/** A step read inside the one before it: a name (count, count?) or a container (count[2], {x}). */
const ACCESS_STEP = /^[~?!*^#@&=%$]*[\p{L}\p{N}_-]+[~?!*^#@&=%$]*$/u;

/**
 * Left to right is nested access in a context (creator, 2026-12-17): a
 * container followed by .name reads name inside it, so spwashi[29].count is
 * count read inside spwashi[29]. Stages that are each a container stay a
 * crawl ({prepare}.{measure}).
 */
const isAccessChain = (items: string[]): boolean =>
  items.length > 1 && /[{[(<]/.test(items[0]) && items.slice(1).every(item => /[{[(<]/.test(item) || ACCESS_STEP.test(item));

/** Whether a path reads its steps one inside the next (spwashi[29].count), not as stages of a crawl. */
export const isAccessPath = (form: Form): boolean =>
  form.kind === "path" && form.join === "." && form.items.slice(1).some(item => !/[{[(<]/.test(item));

const JOIN_TEXT = { ".": ".", "~>": " ~> ", "->": " -> ", ",": ",", ";": "; " } as const;

/** A path's items written back with its join. */
export const joinedPath = (items: readonly string[], join: "~>" | "." | "->" | "," | ";" = "~>"): string => items.join(JOIN_TEXT[join]);

/** The binding at the head of a statement, if it is one: the head (marks, name, op) and its value, so head + value is the text. */
export function bindingOf(text: string): Extract<Form, { kind: "binding" }> | null {
  const match = BINDING.exec(text);
  if (!match) return null;
  const head = match[0];
  return { kind: "binding", head, marks: match[1], name: match[2], op: match[3].includes("=") ? "=" : ":", value: text.slice(head.length) };
}

/**
 * Several plain words with nothing a slot reader would take: a phrase, not a
 * word with an unread tail. A mark anywhere is an operation, not a sentence:
 * `!save the garden` keeps its act, and the words after it are the contour.
 */
const isPhrase = (text: string): boolean => /\s/.test(text) && !/[{}[\]()<>]/.test(text) && !/(^|\s)[~^&@](\s|$)/.test(text) && !text.includes("~>") && !/(^|\s)[~?!*.^#@&=%$]\S/.test(text);

/** Words with no mark and no brace: the contour an operation is about, not a reading that failed. */
export const isContour = (text: string): boolean => /^[\p{L}\p{N}][\p{L}\p{N}\s'’,.-]*$/u.test(text.trim());

/** Whether every bracket in a text closes inside it: `a, [b]` does, and `a] ~> [b` does not. */
function isWhole(text: string): boolean {
  let depth = 0;
  for (const char of text) {
    if ("[{(".includes(char)) depth++;
    else if ("]})".includes(char) && --depth < 0) return false;
  }
  return depth === 0;
}

export function formOf(raw: string): Form {
  const text = raw.trim();
  if (!text) return { kind: "line" };
  if (text.startsWith("#>") && !/[\s{[(<]/.test(text)) return { kind: "header", name: text.slice(2) };
  if (text.startsWith("#:")) return { kind: "tags", tags: text.split(/\s+/) };
  const entry = ENTRY.exec(text);
  if (entry) {
    const said = VERB.exec(entry[2].trim());
    return { kind: "entry", stamp: entry[1].trim(), verb: said?.[1] ?? "", text: (said?.[2] ?? entry[2]).trim() };
  }
  const binding = bindingOf(text);
  if (binding) return binding;
  if (QUOTED.test(text)) return { kind: "prose", text: text.slice(1, -1), quoted: true };
  const reference = REFERENCE.exec(text);
  if (reference && LOOKS_LIKE_FILE.test(reference[2])) return { kind: "reference", mark: reference[1], target: reference[2] };
  const numeric = readNumberForm(text);
  if (!numeric.problem && numeric.value !== undefined && Number.isFinite(numeric.value)) return { kind: "scalar", text };
  const set = SET.exec(text);
  if (set) {
    const items = splitTop(set[2]);
    // One item and no register is a mark with a mode (#[episode], ?["…"]): a line. With no mark, a list is
    // a set of its own ([teal, jade]) when its brackets are one pair, not the ends of two ([a, b] ~> [c, d]).
    // With nothing in it, it is a list that is empty so far ([ ], #[ ]).
    if (set[1] ? items.length !== 1 || set[3] : items.length !== 1 && !set[3] && isWhole(set[2])) return { kind: "set", marks: set[1], items, register: set[3] ?? "" };
  }
  // A flow binds loosest: =seed{rain} -> ~ -> ! is three steps, not a ~ join
  // between arrows. A side that is itself a join leaves the line a line.
  if (text.includes("->")) {
    const items = splitArrows(text);
    if (items.length > 1 && items.every(item => item && !readLine(item).compound)) return { kind: "path", items, join: "->" };
  }
  if ((text.includes("~>") || text.includes(".")) && !readLine(text).compound) {
    if (text.includes("~>")) {
      const items = splitTop(text, "~>");
      if (items.length > 1) return { kind: "path", items, join: "~>" };
    }
    if (text.includes(".")) {
      const items = splitTightDot(text);
      if (isAccessChain(items)) {
        return { kind: "path", items, join: "." };
      }
    }
  }
  // Multi-group container peers separated by top-level `,`, `;`, or `.`
  // (e.g. `<({[a]})>,{[(<&>)]}` or chamber crawls), backed by workbench 2026.12.27 readLineGroups.
  const single = readLine(text);
  if (!single.whole && !single.compound) {
    const grouped = readLineGroups(text);
    if (grouped.groups.length > 1 && !grouped.rest.trim() && grouped.groups.every(group => /[[{(<]/.test(group.text))) {
      const mark = grouped.joins[0]?.mark;
      if (mark && grouped.joins.every(join => join.mark === mark)) {
        return { kind: "path", items: grouped.groups.map(group => group.text), join: mark };
      }
    }
  }
  if (isPhrase(text)) return { kind: "prose", text, quoted: false };
  return { kind: "line" };
}

/** Whether the slot reader should take this text as it stands. */
export const isLineForm = (text: string): boolean => formOf(text).kind === "line";

/** A form a body lays out in its own box (a nested expression, a set, a binding to one), not as one node. */
export function isBlockForm(text: string): boolean {
  const form = formOf(text);
  if (form.kind === "binding") return isBlockForm(form.value);
  if (form.kind === "set" || form.kind === "path") return true;
  return form.kind === "line" && /[[{(<]/.test(text);
}

const unquote = (text: string): string => (QUOTED.test(text.trim()) ? text.trim().slice(1, -1) : text.trim());

/** A file's name and place, short: ./folios/release.spw#ground reads release.spw#ground. */
export const shortTarget = (target: string): string => target.replace(/^.*\//, "") || target;

/**
 * What a form is called on the canvas, as a node's title: the words, not the
 * quotes around them. A field puts its name on the first line and its value
 * under it; an entry puts its stamp first.
 */
export function captionOf(text: string, form: Form = formOf(text)): string {
  switch (form.kind) {
    case "binding": {
      const value = formOf(form.value);
      const said = value.kind === "line" ? form.value.trim() : captionOf(form.value, value);
      return `${form.marks}${form.name}${form.op === ":" ? ":" : " ="}\n${said}`;
    }
    case "prose": return form.text;
    case "scalar": return form.text;
    case "entry": return `${form.stamp}\n${form.verb ? `${form.verb} — ` : ""}${form.text}`;
    case "reference": return `${form.mark}${shortTarget(form.target)}`;
    case "set": return `${form.marks}[${form.items.map(unquote).join(", ")}]`;
    case "path": return joinedPath(form.items, form.join);
    case "header": return `#>${form.name}`;
    case "tags": return form.tags.join(" ");
    default: return text.trim();
  }
}

/** A set's items as they read: quotes taken off. */
export const itemCaption = (item: string): string => {
  const form = formOf(item);
  return form.kind === "line" ? item.trim() : captionOf(item, form);
};

/** Whether a word is marks only (?, ~, #): the reading's head is then its mode. */
export const isMarksOnly = (word: string): boolean => Boolean(word) && MARK_RUN.exec(word)?.[0] === word && [...word].every(char => MARKS.includes(char));

/** A mode written as a sentence (?["Does the ring read?"]): its words, unquoted, or "" when it is not one. */
export function sentenceOf(mode: string): string {
  const text = mode.trim();
  if (QUOTED.test(text)) return text.slice(1, -1);
  return "";
}

/** What a form is called in a sentence, for a message: "a set", "a dated entry". */
export const FORM_NAMES: Record<FormKind, string> = {
  line: "a line",
  binding: "a binding",
  prose: "a sentence",
  scalar: "a number",
  set: "a set",
  path: "a path",
  entry: "a dated entry",
  reference: "a reference",
  header: "a frame",
  tags: "tags",
};
