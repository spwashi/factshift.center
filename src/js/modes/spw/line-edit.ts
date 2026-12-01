// Editing a line by its reading. The selection names a node of the reading
// (a word, a part, a room, the line), never just a run of characters, and
// each edit acts on that node and keeps every other byte of the line:
//
//   grow     the next node outward: the word, its part, the room, the line
//            (Alt+Shift+→; Alt+Shift+← steps back in)
//   earlier  a part trades places with the one before it (Alt+↑), later with
//   later    the one after (Alt+↓); the selection goes with it
//   drop     a part leaves its body with its seam; a room leaves the line
//   wrap     wraps a selection in that pair. A caret opens a room on the
//            joints instead. Typing an opener over a selection wraps it too.
//   close    writes the closers the line still owes (Tab, only while a line
//            owes some; otherwise Tab moves on as it always does)
//
// The edit bar under the line shows only what applies to the selection, so
// on a phone the buttons are the ones that would do something now. Edits go
// through the browser's own insertText where it has one, so its undo undoes
// them; the edges of the screen stay navigation (concept-history.ts), never
// edits (PLAN.md, "Selection chooses, the reading mutates, the edges move").
import { readPaint, regionsAt, type Painted, type Region } from "./line-paint";

type Field = HTMLTextAreaElement;

const PAIRS = [
  { open: "{", close: "}", name: "body" },
  { open: "[", close: "]", name: "mode" },
  { open: "(", close: ")", name: "scene" },
  { open: "<", close: ">", name: "concept" },
] as const;

const short = (text: string, n = 14): string => (text.length > n ? `${text.slice(0, n - 1)}…` : text);

/** The next node outward from the selection, larger than it. */
function outward(painted: Painted, field: Field): Region | null {
  const start = field.selectionStart ?? 0;
  const end = field.selectionEnd ?? start;
  return regionsAt(painted, start, end).find(region => region.end - region.start > end - start) ?? null;
}

/** The part the selection is in (itself, or the part around its word), with its siblings. */
function partOf(painted: Painted, field: Field): Region | null {
  const start = field.selectionStart ?? 0;
  const end = field.selectionEnd ?? start;
  return regionsAt(painted, start, end).find(region => region.kind === "part" && (region.parts?.length ?? 0) > 0) ?? null;
}

/** Replace a span, through the browser's undo where it keeps one, and select what was written (or a caret inside it). */
function write(field: Field, start: number, end: number, text: string, select: [number, number]): void {
  field.focus({ preventScroll: true });
  field.setSelectionRange(start, end);
  let done = false;
  try {
    done = document.execCommand("insertText", false, text);
  } catch {
    done = false;
  }
  if (!done || field.value.slice(start, start + text.length) !== text) {
    field.setRangeText(text, start, end, "end");
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }
  field.setSelectionRange(select[0], select[1]);
  field.dispatchEvent(new Event("select"));
}

/** Each act the bar and the keys offer, and whether it applies now. */
interface Act {
  id: string;
  label: (painted: Painted, field: Field) => string;
  title: string;
  applies: (painted: Painted, field: Field) => boolean;
  run: (painted: Painted, field: Field) => void;
}

const inward: Array<[number, number]> = [];

const ACTS: Act[] = [
  {
    id: "grow",
    label: (painted, field) => `grow · ${short(outward(painted, field)?.name ?? "")}`,
    title: "Select the next node outward (Alt+Shift+→)",
    applies: (painted, field) => Boolean(outward(painted, field)),
    run: (painted, field) => {
      const next = outward(painted, field);
      if (!next) return;
      inward.push([field.selectionStart ?? 0, field.selectionEnd ?? 0]);
      field.setSelectionRange(next.start, next.end);
      field.dispatchEvent(new Event("select"));
    },
  },
  {
    id: "earlier",
    label: () => "↑ earlier",
    title: "Move this part before the one ahead of it (Alt+↑)",
    applies: (painted, field) => (partOf(painted, field)?.index ?? 0) > 0,
    run: (painted, field) => movePart(painted, field, -1),
  },
  {
    id: "later",
    label: () => "↓ later",
    title: "Move this part after the one behind it (Alt+↓)",
    applies: (painted, field) => {
      const part = partOf(painted, field);
      return Boolean(part && (part.index ?? 0) < (part.parts?.length ?? 0) - 1);
    },
    run: (painted, field) => movePart(painted, field, 1),
  },
  {
    id: "drop",
    label: (painted, field) => `drop · ${short(droppable(painted, field)?.name ?? "")}`,
    title: "Take this part or room out of the line",
    applies: (painted, field) => Boolean(droppable(painted, field)),
    run: (painted, field) => drop(painted, field),
  },
  ...PAIRS.map((pair): Act => ({
    id: `wrap-${pair.name}`,
    // A caret opens a room on the joints (prime, then act). Wrap is the
    // selection's own move, and only while something is selected.
    label: () => `wrap ${pair.open}${pair.close}`,
    title: `Wrap the selection as ${pair.name} (type ${pair.open} over a selection)`,
    applies: (_painted, field) => (field.selectionStart ?? 0) !== (field.selectionEnd ?? 0),
    run: (_painted, field) => wrap(field, pair.open, pair.close),
  })),
  {
    id: "close",
    label: (painted, field) => `close ${owedAt(painted, field)?.closers ?? ""}`,
    title: "Write the closers this line still owes (Tab)",
    applies: (painted, field) => Boolean(owedAt(painted, field)),
    run: (painted, field) => {
      const owed = owedAt(painted, field);
      if (!owed) return;
      const at = owed.at + owed.closers.length;
      write(field, owed.at, owed.at, owed.closers, [at, at]);
    },
  },
];

/** The ghost closers on the caret's line, if it owes any. */
function owedAt(painted: Painted, field: Field): { at: number; closers: string } | null {
  const text = field.value;
  const caret = field.selectionStart ?? 0;
  const lineStart = text.lastIndexOf("\n", caret - 1) + 1;
  const lineEnd = text.indexOf("\n", caret) === -1 ? text.length : text.indexOf("\n", caret);
  for (const [at, closers] of painted.ghosts) if (at >= lineStart && at <= lineEnd) return { at, closers };
  return null;
}

/** A part, or a room around the selection, that can leave the line whole. */
function droppable(painted: Painted, field: Field): Region | null {
  const holding = regionsAt(painted, field.selectionStart ?? 0, field.selectionEnd ?? 0);
  return holding.find(region => region.kind === "part" || region.kind === "room") ?? null;
}

function movePart(painted: Painted, field: Field, by: -1 | 1): void {
  const part = partOf(painted, field);
  if (!part?.parts || part.index === undefined) return;
  const other = part.parts[part.index + by];
  if (!other) return;
  const [first, second] = by < 0 ? [other, part] : [part, other];
  const text = field.value;
  const a = text.slice(first.start, first.end);
  const between = text.slice(first.end, second.start);
  const b = text.slice(second.start, second.end);
  // The parts trade places; the seam between them stays where it was.
  const moved = by < 0 ? first.start : first.start + b.length + between.length;
  const length = part.end - part.start;
  write(field, first.start, second.end, `${b}${between}${a}`, [moved, moved + length]);
}

function drop(painted: Painted, field: Field): void {
  const region = droppable(painted, field);
  if (!region) return;
  let start = region.start;
  let end = region.end;
  if (region.kind === "part" && region.parts && region.index !== undefined) {
    // A part takes its seam with it: the one after it, or before it when it is the last.
    const next = region.parts[region.index + 1];
    const prev = region.parts[region.index - 1];
    if (next) end = next.start;
    else if (prev) start = prev.end;
  }
  write(field, start, end, "", [start, start]);
}

function wrap(field: Field, open: string, close: string): void {
  const start = field.selectionStart ?? 0;
  const end = field.selectionEnd ?? start;
  const inner = field.value.slice(start, end);
  // Wrapped, the selection stays on what it held; opened empty, the caret waits inside.
  write(field, start, end, `${open}${inner}${close}`, inner ? [start + 1, start + 1 + inner.length] : [start + 1, start + 1]);
}

/** The bar under the line: one button per act, shown while it applies and the line is being edited. */
function bar(field: Field): HTMLElement {
  const line = field.closest<HTMLElement>(".spw-line");
  let element = line?.parentElement?.querySelector<HTMLElement>(".spw-edit") ?? null;
  if (element) return element;
  element = document.createElement("div");
  element.className = "spw-edit";
  element.setAttribute("role", "toolbar");
  element.setAttribute("aria-label", "Edit the line by its reading");
  // The acts on the selection, then the four pairs, kept together.
  const acts = element.appendChild(document.createElement("span"));
  acts.className = "spw-edit-acts";
  const pairs = element.appendChild(document.createElement("span"));
  pairs.className = "spw-edit-pairs";
  for (const act of ACTS) {
    const button = (act.id.startsWith("wrap-") ? pairs : acts).appendChild(document.createElement("button"));
    button.type = "button";
    button.dataset.edit = act.id;
    button.title = act.title;
    // Pressing a button keeps the field's focus and selection.
    button.addEventListener("pointerdown", event => event.preventDefault());
    button.addEventListener("mousedown", event => event.preventDefault());
    button.addEventListener("click", () => {
      act.run(readPaint(field.value), field);
      sync(field);
    });
  }
  (line ?? field).after(element);
  return element;
}

/** Show the acts that apply to the selection now, each labelled for it. */
function sync(field: Field): void {
  const element = bar(field);
  const painted = readPaint(field.value);
  const editing = document.activeElement === field || element.contains(document.activeElement);
  element.hidden = !editing;
  if (!editing) return;
  for (const button of element.querySelectorAll<HTMLButtonElement>("button[data-edit]")) {
    const act = ACTS.find(each => each.id === button.dataset.edit);
    if (!act) continue;
    const applies = act.applies(painted, field);
    button.hidden = !applies;
    if (applies) button.textContent = act.label(painted, field);
  }
}

const OPENERS: Record<string, string> = { "{": "}", "[": "]", "(": ")", "<": ">" };

/** Wire the acts to the field once: its keys, and the bar that follows its selection. */
export function initLineEdit(field: Field): void {
  if (field.dataset.lineEdit) return;
  field.dataset.lineEdit = "";
  bar(field);
  let frame = 0;
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(() => {
      frame = 0;
      sync(field);
    });
  };
  for (const type of ["input", "keyup", "pointerup", "focus", "select", "selectionchange"]) field.addEventListener(type, schedule);
  document.addEventListener("selectionchange", () => {
    if (document.activeElement === field) schedule();
  });
  field.addEventListener("blur", () => setTimeout(() => sync(field), 0));
  field.addEventListener("keydown", (event) => {
    const painted = readPaint(field.value);
    const run = (id: string) => {
      const act = ACTS.find(each => each.id === id);
      if (!act || !act.applies(painted, field)) return false;
      event.preventDefault();
      act.run(painted, field);
      schedule();
      return true;
    };
    if (event.altKey && event.shiftKey && event.key === "ArrowRight") {
      run("grow");
      return;
    }
    if (event.altKey && event.shiftKey && event.key === "ArrowLeft") {
      const back = inward.pop();
      if (back) {
        event.preventDefault();
        field.setSelectionRange(back[0], back[1]);
        schedule();
      }
      return;
    }
    if (event.altKey && !event.shiftKey && event.key === "ArrowUp") {
      run("earlier");
      return;
    }
    if (event.altKey && !event.shiftKey && event.key === "ArrowDown") {
      run("later");
      return;
    }
    if (event.key === "Tab" && !event.shiftKey && !event.altKey && !event.metaKey && !event.ctrlKey) {
      run("close");
      return;
    }
    // An opener typed over a selection wraps it; over a caret it types as always.
    const closer = OPENERS[event.key];
    if (closer && !event.metaKey && !event.ctrlKey && (field.selectionStart ?? 0) !== (field.selectionEnd ?? 0)) {
      event.preventDefault();
      wrap(field, event.key, closer);
      schedule();
    }
  });
  // A plain click or a typed key starts a new path outward.
  field.addEventListener("pointerdown", () => {
    inward.length = 0;
  });
  sync(field);
}
