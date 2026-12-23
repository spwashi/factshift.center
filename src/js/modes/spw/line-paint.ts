// The prompt, painted by its reading. Under the textarea (whose own text is
// transparent, so the caret, the selection and typing stay the browser's) a
// copy of the same text is laid out with the same metrics and colored by
// what the reader made of each character: the mark before the word, the word,
// each room by its pair ([ ] mode, { } body, ( ) scene, < > concept), the
// body's parts and the seams between them, a join between two expressions,
// and what is not read yet. A brace left open is answered by a ghost of its
// closer after the text, offered, never typed.
//
// Styles: stylesheets/modes/spw/face-cell.scss, face-caret.scss, face-tones.scss.
// The caret chooses the object, as the canvas's focal square does: the
// innermost slot it stands in is lit in the text, named in the window's head
// ("{ } body › water"), and the joint key for that slot is marked, so the
// key's turns read as acting on what the caret is in (TOOLS.md, slice P2;
// .spw/caches/factshift-control-alignment: the context chooses the object,
// never the verb). The tones are the canvas's: parts as its orange part
// nodes, the concept as its olive node, the word in the ink.
import { readLine } from "./open-forms.ts";
import type { SlotReading } from "../../vendor/spw-reader/reader.min.js";
import { markToneType } from "../../../ts/simulation/expression-palette";
import { bindingOf, formOf } from "./line-forms";

const MARKS = /^[~?!*.^#@&=%$]+/;
const PARTICLE_PREFIX = /^(?:#>|#:|#!|~#)/;
const ROOMS = ["mode", "body", "scene", "concept"] as const;
type Room = (typeof ROOMS)[number];
const PAIR: Record<Room, string> = { mode: "[ ]", body: "{ }", scene: "( )", concept: "< >" };
const CLOSER: Record<string, string> = { "[": "]", "{": "}", "(": ")", "<": ">", "((": "))", "<<": ">>" };
const CLOSE_CHARS = new Set(["]", "}", ")", ">"]);

/** A node of the reading, by its span in the text: what a selection can be (line-edit.ts). */
export type Region = {
  start: number;
  end: number;
  name: string;
  depth: number;
  /** The joint key that acts on it (operator-field.ts), or "". */
  joint: string;
  kind: "mark" | "word" | "room" | "part" | "join" | "rest" | "line";
  /** For a part: every part of its body, in order, and which one it is. */
  parts?: Array<{ start: number; end: number }>;
  index?: number;
};

type Paint = { tone: string[]; regions: Region[]; text: string };

function mark(paint: Paint, from: number, to: number, tone: string, onlyUnset = false): void {
  for (let at = from; at < to; at += 1) {
    if (onlyUnset && paint.tone[at]) continue;
    paint.tone[at] = tone;
  }
}

function paintReading(reading: SlotReading, offset: number, depth: number, paint: Paint, top: string): void {
  if (reading.compound) {
    paintReading(reading.compound.left, offset, depth, paint, top);
    paintReading(reading.compound.right, offset, depth, paint, top);
    const at = offset + reading.compound.at;
    const joinType = markToneType(reading.compound.mark);
    mark(paint, at, at + reading.compound.mark.length, joinType ? `join op-${joinType}` : "join");
    paint.regions.push({ start: at, end: at + reading.compound.mark.length, name: `${reading.compound.mark} ${reading.compound.bond}`, depth, joint: "between", kind: "join" });
    return;
  }
  // A valence written before the word (bane[bone]{limit}) is the line's
  // charge, not its word: toned as a mark, so it is not left bare.
  if (reading.chargeSpan) mark(paint, offset + reading.chargeSpan.start, offset + reading.chargeSpan.end, "mark charge");
  const word = reading.word;
  if (word.text) {
    const particle = word.text.match(PARTICLE_PREFIX)?.[0] ?? "";
    const marks = particle || (word.text.match(MARKS)?.[0] ?? "");
    const start = offset + word.start;
    const opType = markToneType(marks);
    mark(paint, start, start + marks.length, opType ? `mark op-${opType}` : "mark");
    mark(paint, start + marks.length, offset + word.end, depth ? "part" : "word");
    if (marks) paint.regions.push({ start, end: start + marks.length, name: `mark ${marks}`, depth, joint: depth ? top : "mark", kind: "mark" });
    const bare = word.text.slice(marks.length);
    paint.regions.push({ start, end: offset + word.end, name: depth ? bare : "word", depth, joint: depth ? top : "word", kind: "word" });
  }
  for (const room of ROOMS) {
    const span = reading.slots[room];
    if (!span) continue;
    const joint = depth ? top : room;
    mark(paint, offset + span.start, offset + span.start + 1, `${room} brace`);
    mark(paint, offset + span.end - 1, offset + span.end, `${room} brace`);
    paint.regions.push({ start: offset + span.start, end: offset + span.end, name: PAIR[room].concat(` ${room}`), depth, joint, kind: "room" });
    if (room === "body") {
      const parts = reading.parts.map(part => ({ start: offset + part.start, end: offset + part.end }));
      reading.parts.forEach((part, index) => {
        paint.regions.push({ start: offset + part.start, end: offset + part.end, name: part.text.trim(), depth: depth + 1, joint, kind: "part", parts, index });
        paintReading(part.reading, offset, depth + 1, paint, joint);
      });
      // What the parts leave between them is the seam: , ; . ~>
      for (let at = offset + span.innerStart; at < offset + span.innerEnd; at += 1) {
        if (!paint.tone[at] && paint.text[at]?.trim()) paint.tone[at] = "seam";
      }
    } else {
      for (let at = offset + span.innerStart; at < offset + span.innerEnd; at += 1) {
        if (!paint.tone[at] && paint.text[at]?.trim()) paint.tone[at] = `${room} inner`;
      }
    }
  }
}

/**
 * The closers a line still owes, innermost first.
 * Ignores quoted strings (`"`, `'`, `` ` ``), ignores `>` when part of `~>`, `->`, or `#>`,
 * and pairs double bounds `<< >>` and `(( ))` cleanly.
 */
export function owed(line: string): string {
  const open: string[] = [];
  let quote: string | null = null;
  for (let at = 0; at < line.length; at += 1) {
    const char = line[at];
    const next = line[at + 1];
    const prev = line[at - 1];
    if (quote) {
      if (char === "\\") at += 1;
      else if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      quote = char;
      continue;
    }
    if ((char === "<" && next === "<") || (char === "(" && next === "(")) {
      open.push(char + next);
      at += 1;
      continue;
    }
    if ((char === ">" && next === ">") || (char === ")" && next === ")")) {
      const top = open[open.length - 1];
      if (top && CLOSER[top] === char + next) {
        open.pop();
        at += 1;
        continue;
      }
    }
    if (char === ">" && (prev === "~" || prev === "-" || prev === "#")) continue;
    if (char === "[" || char === "{" || char === "(" || char === "<") {
      open.push(char);
    } else if (CLOSE_CHARS.has(char) && CLOSER[open[open.length - 1]] === char) {
      open.pop();
    }
  }
  return open.reverse().map(token => CLOSER[token]).join("");
}

export interface Painted {
  /** One tone per character of the text ("" for unread space). */
  tone: string[];
  regions: Region[];
  /** Ghost closers per line end, by the offset they follow. */
  ghosts: Map<number, string>;
}

/** Read every line of the prompt into tones and regions. */
export function readPaint(text: string): Painted {
  const paint: Paint = { tone: new Array<string>(text.length).fill(""), regions: [], text };
  const ghosts = new Map<number, string>();
  let offset = 0;
  for (const line of text.split("\n")) {
    if (line.trim()) {
      const lead = line.length - line.trimStart().length;
      paint.regions.push({ start: offset + lead, end: offset + line.trimEnd().length, name: "the line", depth: -1, joint: "", kind: "line" });
      // A statement the canvas reads by its form (line-forms.ts) is painted
      // as it is drawn: a binding's name quietly, as the file's name for
      // what follows, and its value read as a line; a sentence, a set, an
      // entry or a reference as read whole, not as an unread tail.
      let from = offset + lead;
      let said = line.slice(lead);
      const binding = bindingOf(said);
      if (binding) {
        const name = from + binding.marks.length;
        const bindType = markToneType(binding.marks);
        mark(paint, from, name, bindType ? `mark op-${bindType}` : "mark");
        mark(paint, name, name + binding.name.length, "name");
        mark(paint, name + binding.name.length, from + binding.head.length, "seam");
        paint.regions.push({ start: from, end: from + binding.head.trimEnd().length, name: `${binding.name} ${binding.op}`, depth: 0, joint: "", kind: "mark" });
        from += binding.head.length;
        said = binding.value;
      }
      const form = formOf(said);
      if (form.kind !== "line" && form.kind !== "header") {
        mark(paint, from, from + said.trimEnd().length, "said");
        offset += line.length + 1;
        continue;
      }
      const reading = readLine(said);
      paintReading(reading, from, 0, paint, "");
      if (!reading.whole) {
        mark(paint, from + reading.restStart, offset + line.length, "rest", true);
        for (let at = offset; at < offset + line.length; at += 1) if (!text[at].trim()) paint.tone[at] = "";
        paint.regions.push({ start: from + reading.restStart, end: offset + line.length, name: "not read yet", depth: 0, joint: "", kind: "rest" });
        const closers = owed(said);
        if (closers) ghosts.set(offset + line.replace(/\s+$/, "").length, closers);
      }
    }
    offset += line.length + 1;
  }
  return { tone: paint.tone, regions: paint.regions, ghosts };
}

/** The innermost region the caret (or the selection, start to end) stands in, and the ones around it. */
export function regionsAt(painted: Painted, start: number, end = start): Region[] {
  return painted.regions
    .filter(region => region.start <= start && end <= region.end)
    .sort((a, b) => (b.end - b.start === a.end - a.start ? b.depth - a.depth : (a.end - a.start) - (b.end - b.start)));
}

function render(target: HTMLElement, text: string, painted: Painted, here: Region | null): void {
  target.replaceChildren();
  let run = "";
  let runTone = "";
  let runHere = false;
  const flush = () => {
    if (!run) return;
    if (!runTone && !runHere) target.append(document.createTextNode(run));
    else {
      const span = target.appendChild(document.createElement("span"));
      span.className = runTone.split(" ").filter(Boolean).map(tone => `t-${tone}`).join(" ");
      if (runHere) span.dataset.here = "";
      span.textContent = run;
    }
    run = "";
  };
  for (let at = 0; at <= text.length; at += 1) {
    const ghost = painted.ghosts.get(at);
    if (ghost) {
      flush();
      const span = target.appendChild(document.createElement("span"));
      span.className = "t-ghost";
      span.textContent = ghost;
    }
    if (at === text.length) break;
    const tone = painted.tone[at] ?? "";
    const isHere = Boolean(here && at >= here.start && at < here.end);
    if (tone !== runTone || isHere !== runHere) {
      flush();
      runTone = tone;
      runHere = isHere;
    }
    run += text[at];
  }
  flush();
  // A last empty line still takes its height, as the textarea's does.
  target.append(document.createTextNode(text.endsWith("\n") || !text ? "​" : ""));
}

type Field = HTMLTextAreaElement;

/** Say where the caret stands, and mark the joint key it chooses. */
function sayAt(field: Field, regions: Region[]): void {
  const at = document.querySelector<HTMLElement>("[data-role=spw-at]");
  const focused = document.activeElement === field;
  const inner = regions[0];
  if (at) {
    const outer = regions.find(region => region !== inner && region.depth < (inner?.depth ?? 0) && region.name.includes(" "));
    at.textContent = focused && inner ? [outer?.name, inner.name].filter(Boolean).join(" › ") : "";
  }
  const joint = focused ? (regions.find(region => region.joint)?.joint ?? "") : "";
  document.querySelectorAll<HTMLElement>(".spw-keys button[data-joint]").forEach(key => {
    key.toggleAttribute("data-at", Boolean(joint) && key.dataset.joint === joint);
  });
}

/** Paint the field's text under it as it changes, and as the caret moves. Wired once per field. */
export function initLinePaint(field: Field): void {
  if (field.dataset.painted) return;
  field.dataset.painted = "";
  let paintLayer = field.parentElement?.querySelector<HTMLElement>(".spw-paint");
  if (!paintLayer) {
    paintLayer = document.createElement("pre");
    paintLayer.className = "spw-paint";
    paintLayer.setAttribute("aria-hidden", "true");
    field.before(paintLayer);
  }
  const layer = paintLayer;
  let frame = 0;
  const repaint = () => {
    frame = 0;
    const text = field.value;
    const painted = readPaint(text);
    const focused = document.activeElement === field;
    const caret = field.selectionStart ?? text.length;
    const regions = focused ? regionsAt(painted, caret, field.selectionEnd ?? caret) : [];
    render(layer, text, painted, focused ? (regions[0] ?? null) : null);
    layer.dataset.empty = String(!text);
    sayAt(field, regions);
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(repaint);
  };
  for (const type of ["input", "keyup", "pointerup", "focus", "blur", "select", "selectionchange"]) field.addEventListener(type, schedule);
  document.addEventListener("selectionchange", () => {
    if (document.activeElement === field) schedule();
  });
  // Others set the prompt's text directly (a primed line, a held line): paint those too.
  const native = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value");
  if (native?.get && native.set) {
    Object.defineProperty(field, "value", {
      configurable: true,
      get() {
        return native.get!.call(this);
      },
      set(value: string) {
        native.set!.call(this, value);
        schedule();
      },
    });
  }
  repaint();
}
