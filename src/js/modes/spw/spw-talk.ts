import { questFocus, editFocus } from "./quest-focus.js";
import { SPW_PARSER_BUILD } from "../../vendor/spw-reader/reader.min.js";
// The lines a conversation has held, in the Spw window: each line run, each
// expression of a .spw file loaded, each script a link carried here, newest
// first. Folded to one row ("lines · n") until opened. A row's verbs build on
// the context: a tap holds that line again; + adds it into the held line's
// body, so what was said becomes part of what is said next. The held line
// names the line above and the line below (the same order ↑ ↓ walks). It
// opens that line on spw.quest when the room can take it: pivot and rest
// only to 200 characters, rest only with a { } body, edit by #spw64, and
// read in the parser. Arcs names the season. A .spw file comes in by the load button or by a drop
// anywhere on the page, a script by a link's #spw64= fragment (base64url, so
// it never reaches a server); each top-level expression becomes a row, and
// the first is held. The thread is kept in this browser, and clear lets
// every line but the held one go.
//
// An edit to the held line rewrites its row in place; a new concept takes a
// new row at the top. The thread is walked in the order it is shown: ↑ n of N ↓ beside the window's name
// (and ↑ ↓ in a prompt that says what is held) hold the line above or below,
// the count says where you are, and the row held is kept in view. A row's ⇆
// compares the held line with it (spw-compare.ts), so walking the thread
// walks every line past one reference.
import { getHeldLine, onHeldLine, setHeldLine } from "./held-line";
import { redrawHeldExpressions } from "../../ui/held-expressions";
import { ANATOMY_KIND, editLine } from "./line-anatomy";
import { frameIfOverflowing } from "../../simulation/pinch";
import { getNodeCollection } from "../../simulation/nodes/management/collection";
import { ensureSpwashiInterface } from "../../spwashi/interface";
import { bindingOf, formOf, isBlockForm } from "./line-forms";
import { compareWith, keptOf, onKept, perspectiveOf, referenceLine } from "./spw-kept";
import { initSpwCompare, keepingSaid } from "./spw-compare";
import { isConceptMove } from "../../ui/concept-history";
import { MAP_FEATURES, initFileMap, mapFeature, showFileMap } from "./file-map";
import { arrivalOf, frameOf, isPlacing } from "./file-subject";
import { readQuestSnippet, type QuestSnippet } from "./quest-snippet";
import { sayNearHandle } from "../../ui/handle-said";
import { arrowHint, type ArrowState } from "./line-place";
import { initTreeTrail, setTrailFile, trailLineEdited } from "../../ui/tree-trail";
import { initHandFeel } from "../../simulation/nodes/hand-feel";
import { initStageMarks } from "../../ui/stage-marks";
import { recordActivation } from "../../ui/activation-trail";
import { readSentShot, rollDailies } from "../../ui/attention-dailies";
import {
  crawlSpwPath,
  getSpwNode,
  ingestSpwDocument,
  setCurrentSpwPath,
  stripSpwComments,
  suggestPastedSpwPath,
} from "./spw-tree";

/**
 * A kept line, where it came from, and the file it belongs to (its frame, else its source), so a step stays in one file.
 * Rows kept before 2026-11-28 have no file and walk together. `of` is how many lines the file says, so an edge the
 * thread's limit cut can say how much of the file it keeps instead of calling it the file's last line.
 */
type Row = { line: string; from: string; file?: string; of?: number };

const KEY = "factshift.talk";
const LIMIT = 40;
const QUEST = "https://spw.quest";
const SITE_PARSER = "https://spwashi.com/tools/spw-parser/";
/** Pivot and physics both stop at 200 characters (pivot.js, physics.js). Edit carries the whole line. */
const OPEN_LIMIT = 200;

let rows: Row[] = (() => {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(kept) ? kept.filter((row): row is Row => typeof row?.line === "string").slice(-LIMIT) : [];
  } catch {
    return [];
  }
})();
let holding = false;

function keep(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(rows.slice(-LIMIT)));
  } catch {
    // A private window keeps nothing; the thread holds for this visit.
  }
}

/** Text as base64url, the form a link's fragment carries between spw.quest and here. */
export function toSpw64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  bytes.forEach(byte => (binary += String.fromCharCode(byte)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromSpw64(code: string): string {
  const base = code.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base + "=".repeat((4 - (base.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(binary, char => char.charCodeAt(0)));
}

/**
 * A .spw text's top-level statements: a line at depth zero, or a block until
 * its braces close. Inside a block's { }, each line is a statement, so a line
 * break reads as "; " (a stream's entries, a record's fields, an episode's
 * scenes stay apart as parts in order) unless the line already ends with a
 * separator or an opener, or the next begins with a closer or a separator;
 * inside [ ] and ( ) it is a space. Quotes are read a line at a time, so a
 * brace in a sentence is not a brace. Comments are left out at any depth: // lines,
 * and whatever the reader tokenizes as a comment (spw-tree.ts stripSpwComments).
 */
export function topLevelExpressions(text: string): string[] {
  const out: string[] = [];
  const open: string[] = [];
  let current = "";
  for (const raw of stripSpwComments(text).split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("//") || /^#(\s|$)/.test(line)) continue;
    if (!current) current = line;
    else {
      const opened = /[{[(]$/.test(current);
      const closes = /^[}\])]/.test(line);
      const joined = /([,;]|~>)$/.test(current) || /^([,;]|~>)/.test(line);
      current += open.at(-1) === "{" && !opened && !closes && !joined ? `; ${line}` : `${opened || closes ? "" : " "}${line}`;
    }
    let quote = "";
    for (const char of line) {
      if (quote) {
        if (char === quote) quote = "";
      } else if (char === "`" || char === '"') quote = char;
      else if ("{[(".includes(char)) open.push(char);
      else if ("}])".includes(char)) open.pop();
    }
    if (!open.length) {
      out.push(current.replace(/([{[(])\s+/g, "$1").replace(/\s+([}\])])/g, "$1"));
      current = "";
    }
  }
  if (current.trim()) out.push(current.trim());
  return out;
}

function add(line: string, from: string, file?: string): void {
  const text = line.trim();
  if (!text) return;
  if (rows[rows.length - 1]?.line === text && rows[rows.length - 1]?.file === file) return;
  rows = [...rows.filter(row => row.line !== text), { line: text, from, ...(file ? { file } : {}) }].slice(-LIMIT);
  keep();
}

/** The held line's reading as one box: its own regions (line-anatomy.ts names them under "anatomy"; empty seats are not the reading) and its nodes with their labels. */
function frameHeldReading(): void {
  const boxes = (ensureSpwashiInterface().regions ?? [])
    .filter(region => region.id.startsWith(ANATOMY_KIND) && !region.empty)
    .map(region => ({ left: region.x, top: region.y, right: region.x + region.width, bottom: region.y + region.height }));
  for (const node of getNodeCollection()) {
    if (!String(node.kind ?? "").split(" + ").includes(ANATOMY_KIND) || typeof node.x !== "number" || typeof node.y !== "number") continue;
    const r = Math.max(node.r ?? 12, 12);
    boxes.push({ left: node.x - r, top: node.y - r, right: node.x + r, bottom: node.y + r + LABEL_ROOM });
  }
  if (!boxes.length) return;
  const left = Math.min(...boxes.map(box => box.left));
  const top = Math.min(...boxes.map(box => box.top));
  const right = Math.max(...boxes.map(box => box.right));
  const bottom = Math.max(...boxes.map(box => box.bottom));
  frameIfOverflowing({ x: left, y: top, width: right - left, height: bottom - top });
}
/** A node's name sits under its circle. */
const LABEL_ROOM = 22;

function hold(line: string, address = true, step = false): void {
  holding = true;
  // Another line of the thread is not the entered node: its frame stays behind (held-line.ts).
  setHeldLine(line, { leaveFrame: true, address, step });
  holding = false;
  render();
  // The held reading shows whole: a realistic line can read taller than the
  // stage leaves open, so the camera fits it once it is laid out (pinch.ts),
  // on arrival and on every step, unless a hand has moved the camera.
  requestAnimationFrame(frameHeldReading);
}

let carried: ReturnType<typeof questFocus> = null;

/** Open the selected expression when the link identifies one complete row. */

export function loadSpwText(text: string, from: string, opts: { ingest?: boolean; snippet?: QuestSnippet; focus?: string } = {}): number {
  const expressions = topLevelExpressions(text);
  const focus = questFocus(text, opts.focus, expressions);
  if (!expressions.length) {
    if (focus) {
      carried = focus;
      render();
      const panel = thread();
      if (panel) panel.open = true;
    }
    return 0;
  }
  // Each line keeps the file it came from, so ↑ ↓ walk this file and stop at its edges.
  const file = frameOf(expressions) || from;
  for (const expression of [...expressions].reverse()) add(expression, from, file);
  const said = new Set(expressions.filter(expression => !isPlacing(expression))).size;
  rows = rows.map(row => (row.file === file ? { ...row, of: said } : row));
  keep();
  if (opts.ingest !== false) {
    const targetPath = from.startsWith('/') ? from : suggestPastedSpwPath(text);
    ingestSpwDocument(targetPath, text, from === 'pasted' ? 'pasted' : 'crawled');
  }
  recordActivation({
    kind: 'script',
    id: `script:${from}`,
    family: 'spw',
    label: `${from} (${expressions.length})`,
    spw: `~load[${from}] · ${expressions.length}`,
  });
  // A multi-statement .spw file opens in whole-file view so its frames,
  // expressions, and cross-references are all immediately visible; tapping any
  // expression drills straight into its full single-line anatomy. Single-line
  // inputs and Quest snippets hold their expression directly.
  const arrival = arrivalOf(expressions);
  const substantive = expressions.filter(expression => !isPlacing(expression));
  setTrailFile(frameOf(expressions), expressions, opts.snippet);
  carried = focus;
  if (carried?.line) {
    hold(carried.line, false);
    sayNearHandle(`held · line ${carried.number} · ${carried.role}`);
  } else if (!opts.snippet && substantive.length >= 2) {
    // The map is titled for the file: its frame, or its path's last part; a paste or a typed run has neither.
    const frame = frameOf(expressions);
    const titled = frame ? `#>${frame}` : from.includes("/") ? from.split("/").filter(Boolean).at(-1) ?? "" : "";
    const summary = showFileMap(expressions, "whole", line => hold(line, true), titled);
    render();
    sayNearHandle(`file · ${summary}`);
  } else {
    hold(arrival.line, !opts.snippet && !carried);
    sayNearHandle(`held · ${arrival.why}`);
  }
  const panel = thread();
  if (panel) panel.open = true;
  say(`${expressions.length} from ${from}`);
  return expressions.length;
}

/** Open a `.spw` directory or file/ref in local tree memory, crawling remote links when empty. */
export async function openSpwTreePath(pathOrRef: string): Promise<void> {
  const existing = getSpwNode(pathOrRef);
  if (existing?.kind === 'dir') {
    setCurrentSpwPath(existing.path);
    sayNearHandle(`^dir ${existing.path}`);
    return;
  }
  const result = await crawlSpwPath(pathOrRef);
  if (result.node.source.trim()) {
    const count = loadSpwText(result.node.source, result.node.path, { ingest: false });
    sayNearHandle(count > 0 ? result.message : `opened ${result.node.name}`);
  } else {
    sayNearHandle(result.message);
  }
}

function say(text: string): void {
  const status = document.querySelector<HTMLOutputElement>("#spw-prompt-status");
  if (status) status.textContent = text;
}

/** + : the row's line, as one more part of the held line's body. */
function addToHeld(line: string): void {
  const held = getHeldLine();
  if (!held) {
    hold(line);
    return;
  }
  // A body with a join keeps its own; a body of one part (or none) takes the
  // new part held together with it, never welded into one name.
  const next = editLine(held, [""], (_target, slots, parts) => {
    if (parts.length >= 2) parts.push(line);
    else slots.body = slots.body ? `${slots.body}, ${line}` : line;
  });
  if (next !== held) hold(next);
  say(next !== held ? `+ ${line.length > 30 ? `${line.slice(0, 29)}…` : line}` : "the line stays as it is");
}

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);

/** The thread in the order it is shown, newest first (a file loaded reads in its own order). */
const shownRows = (): Row[] => [...rows].reverse();

/** A file as the edge says it: its frame (#>name), or a path's last part; a paste has no name to say. */
const fileName = (file?: string): string => {
  if (!file || file === "pasted" || file === "typed") return "";
  if (file.includes("/")) return ` of ${file.split("/").filter(Boolean).at(-1) ?? file}`;
  return ` of ${/^#>/.test(file) ? file : `#>${file}`}`;
};

/** The file a step walks: the held line's, else the file loaded last. */
const fileInHand = (): string | undefined => {
  const held = getHeldLine();
  const row = rows.find(each => each.line === held) ?? rows[rows.length - 1];
  return row?.file;
};

/** The lines a step lands on: what a file says, not its frame, tags or pointers. A row held by hand stays in, so a reader on one is not lost. */
const steppableRows = (): Row[] => {
  const file = fileInHand();
  const all = shownRows().filter(row => row.file === file);
  const content = all.filter(row => !isPlacing(row.line));
  // A thread of only frames and pointers can still be walked.
  return content.length ? all.filter(row => !isPlacing(row.line) || row.line === getHeldLine()) : all;
};

/** How much of the file in hand the thread keeps: the lines it says here, and how many the file says (0 when unknown). */
const fileKept = (order: Row[]): { kept: number; said: number } => ({
  kept: order.filter(row => !isPlacing(row.line)).length,
  said: order.find(row => row.of)?.of ?? 0,
});

/** Where the held line stands among the lines a step lands on, how many there are, and how much of its file the thread keeps. */
export function threadPosition(): { at: number; of: number; kept: number; said: number } {
  const order = steppableRows();
  return { at: order.findIndex(row => row.line === getHeldLine()), of: order.length, ...fileKept(order) };
}

/**
 * The edge a step stopped at, in words that stay true: the file's first line, its last, or, below the last line the
 * thread keeps, how much of the file that is. A file is loaded first line newest, so the limit (LIMIT) cuts its end.
 */
function edgeOf(by: -1 | 1, order: Row[]): string {
  const of = fileName(fileInHand());
  const { kept, said } = fileKept(order);
  if (by > 0 && said > kept) return `the thread keeps ${kept} of ${said} lines${of}`;
  return by < 0 ? `the first line${of}` : `the last line${of}`;
}

/** Preview whether holding the line above (-1) or below (1) would land, and its concise label. */
export function canStepThread(by: -1 | 1): { can: boolean; label: string } {
  const order = steppableRows();
  if (order.length < 2) return { can: false, label: "" };
  const { at } = threadPosition();
  const next = at < 0 ? (by > 0 ? 0 : order.length - 1) : at + by;
  const row = order[next];
  if (!row) return { can: false, label: edgeOf(by, order) };
  const shortLine = row.line.length > 26 ? `${row.line.slice(0, 25)}…` : row.line;
  const dirWord = by < 0 ? "line above" : "line below";
  return { can: true, label: `${dirWord} · ${shortLine}` };
}

/** Hold the line above (-1) or below (1) the held one in the thread as shown; false when there is none. */
export function stepThread(by: -1 | 1): boolean {
  const order = steppableRows();
  if (order.length < 2) return false;
  const { at } = threadPosition();
  const next = at < 0 ? (by > 0 ? 0 : order.length - 1) : at + by;
  const row = order[next];
  if (!row) {
    // The edge of the file in hand: another file's lines are on the hash's ← →, not past this one's last.
    sayNearHandle(edgeOf(by, order));
    return false;
  }
  hold(row.line, true, true);
  saidPlace(next, order.length, row.line);
  return true;
}

/** Where a step landed, in the Spw window and beside the handle, since the window is usually closed. */
function saidPlace(at: number, of: number, line: string): void {
  const text = `line ${at + 1} of ${of} · ${line.length > 34 ? `${line.slice(0, 33)}…` : line}`;
  say(text);
  sayNearHandle(text);
}

/** Where the held line is among the lines a step lands on, for the trail and the corner box. */
export function threadPlace(): { at: number; of: number; kept: number; said: number } {
  return threadPosition();
}

export function threadLines(): Array<{ line: string; from: string; active: boolean }> {
  const held = getHeldLine();
  return steppableRows().map(row => ({ line: row.line, from: row.from, active: row.line === held }));
}

export function holdThreadIndex(index: number): boolean {
  const order = steppableRows();
  const row = order[index];
  if (!row) return false;
  hold(row.line, true, true);
  saidPlace(index, order.length, row.line);
  return true;
}

/** Step directly to the first (direction: -1) or last (direction: 1) line in the document thread. */
export function stepThreadToEdge(direction: -1 | 1): boolean {
  const order = steppableRows();
  if (order.length < 2) return false;
  const next = direction < 0 ? 0 : order.length - 1;
  const row = order[next];
  if (!row || row.line === getHeldLine()) return false;
  hold(row.line, true, true);
  saidPlace(next, order.length, row.line);
  return true;
}

/** A row's line with its head first: a binding's name and its value's word, else the marked word. */
function rowCode(line: string): string {
  const { cut } = lineHead(line);
  return `<b>${escape(line.slice(0, cut))}</b>${escape(line.slice(cut))}`;
}

/** The marked word a neighbor is known by, short enough for the arc. */
function lineHead(line: string): { cut: number; label: string } {
  const binding = bindingOf(line);
  const from = binding ? binding.head.length : 0;
  const word = /^\s*[~?!*.^#@&=%$]*[^\s[{(<]*/.exec(line.slice(from))?.[0] ?? "";
  const cut = from + word.length;
  const raw = (line.slice(0, cut).trim() || line).replace(/\s+/g, " ");
  return { cut, label: raw.length > 22 ? `${raw.slice(0, 21)}…` : raw };
}

/** The held line's neighbors in the order ↑ ↓ walks, and the doors that open that line. */
function heldArc(line: string): string {
  const order = steppableRows();
  const at = order.findIndex(row => row.line === line);
  const neighbor = (row: Row | undefined, dir: "↑" | "↓") => {
    const way = dir === "↑" ? "above" : "below";
    const end = dir === "↑" ? "first" : "last";
    if (!row) return `<span class="spw-arc-edge">${dir} ${end}</span>`;
    return `<button type="button" data-hold="${rows.indexOf(row)}" title="Hold the line ${way}: ${escape(row.line)}">${dir} ${escape(lineHead(row.line).label)}</button>`;
  };
  const arc = at < 0 || order.length < 2 ? "" : `<nav class="spw-arc" aria-label="This line among the thread">${neighbor(order[at - 1], "↑")}<span class="spw-arc-here">held</span>${neighbor(order[at + 1], "↓")}</nav>`;
  const open = line.length <= OPEN_LIMIT;
  const pivot = open ? `<a href="${QUEST}/pivot?line=${encodeURIComponent(line)}" target="_blank" rel="noopener" title="Turn one slot of this line on spw.quest">pivot</a>` : "";
  // The floor lays out one expression with a { } body; it says why it refuses any other.
  const rest = open && line.includes("{") ? `<a href="${QUEST}/physics?line=${encodeURIComponent(line)}" target="_blank" rel="noopener" title="Feel this line at rest on spw.quest">rest</a>` : "";
  const edit = `<a data-edit href="${QUEST}/build#spw64=${toSpw64(line)}" target="_blank" rel="noopener" title="Edit this line on spw.quest">edit</a>`;
  const read = `<a href="${SITE_PARSER}?spw_source=${encodeURIComponent(line)}#literal-parser" target="_blank" rel="noopener" title="Read this line in the parser on spwashi.com">read</a>`;
  const doors = `<nav class="spw-quest" aria-label="Open this line">${pivot}${rest}${edit}<span class="spw-open-where">site</span>${read}</nav>`;
  return `${arc}${doors}`;
}

/** Where the prompt's caret is, for the hint and for ↑ ↓. */
export function readArrowState(): ArrowState {
  const field = document.querySelector<HTMLTextAreaElement | HTMLInputElement>("#spw-parse-field");
  const prompt = field?.value ?? "";
  const start = field?.selectionStart ?? 0;
  const end = field?.selectionEnd ?? 0;
  let wrapped = false;
  if (field && field.scrollHeight > 0) {
    const style = getComputedStyle(field);
    const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2;
    const pad = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
    const rowsPainted = Math.round((field.scrollHeight - pad) / lineHeight);
    wrapped = rowsPainted > prompt.split("\n").length;
  }
  return { of: threadPosition().of, prompt, held: getHeldLine(), start, end, wrapped };
}

/** The hint says whether ↑ ↓ will change the line or move the caret. */
export function refreshArrowHint(): void {
  const hint = document.querySelector<HTMLElement>("[data-role=spw-hint]");
  if (hint) hint.textContent = arrowHint(readArrowState());
}

/** ↑ n of N ↓ beside the window's name, while the thread holds two lines or more. */
function renderStepper(): void {
  const field = document.querySelector<HTMLElement>("#spw-container .spw-field");
  if (!field) return;
  let step = field.querySelector<HTMLElement>(".spw-step");
  if (!step) {
    step = document.createElement("div");
    step.className = "spw-step";
    step.setAttribute("role", "group");
    step.setAttribute("aria-label", "Lines of the thread");
    step.innerHTML = `<button type="button" data-step="-1">↑</button><span data-role="spw-step-at" aria-live="polite"></span><button type="button" data-step="1">↓</button>`;
    field.querySelector(".spw-head")?.after(step);
    step.addEventListener("click", (event) => {
      const button = (event.target as Element | null)?.closest<HTMLButtonElement>("[data-step]");
      if (button) stepThread(Number(button.dataset.step) as -1 | 1);
    });
  }
  const order = steppableRows();
  const { at, of } = threadPosition();
  step.hidden = of < 2;
  const count = step.querySelector<HTMLElement>("[data-role=spw-step-at]");
  if (count) {
    count.textContent = `${at < 0 ? "–" : at + 1} of ${of}`;
    count.title = at < 0 ? "the held line is not in the thread" : `line ${at + 1} of ${of}`;
  }
  const [up, down] = step.querySelectorAll<HTMLButtonElement>("[data-step]");
  const above = at < 0 ? order[order.length - 1] : order[at - 1];
  const below = at < 0 ? order[0] : order[at + 1];
  up.disabled = !above;
  down.disabled = !below;
  up.title = above ? `Hold the line above (↑): ${above.line}` : "the first line";
  down.title = below ? `Hold the line below (↓): ${below.line}` : "the last line";
  up.setAttribute("aria-label", above ? "Hold the line above" : "No line above");
  down.setAttribute("aria-label", below ? "Hold the line below" : "No line below");
  refreshArrowHint();
}

function thread(): HTMLDetailsElement | null {
  let element = document.querySelector<HTMLDetailsElement>("#spw-talk");
  if (element) return element;
  const container = document.querySelector("#spw-container");
  if (!container) return null;
  element = document.createElement("details");
  element.id = "spw-talk";
  container.append(element);
  element.addEventListener("click", (event) => {
    const link = (event.target as Element | null)?.closest("a");
    if (link) {
      if (link.hasAttribute("data-edit")) {
        const line = getHeldLine();
        const field = document.querySelector("#spw-parse-field");
        link.href = `${QUEST}/build#spw64=${toSpw64(line)}${editFocus(line, field, SPW_PARSER_BUILD.commit)}`;
      }
      return;
    }
    const target = (event.target as Element | null)?.closest<HTMLElement>("[data-hold], [data-add], [data-load], [data-map], [data-compare], [data-clear-thread]");
    if (!target) return;
    if (target.dataset.clearThread !== undefined) {
      // Clear lets the thread go but the held line, which is what the canvas shows.
      event.preventDefault();
      const held = getHeldLine();
      carried = null;
      const gone = rows.filter(row => row.line !== held).length;
      rows = rows.filter(row => row.line === held);
      keep();
      render();
      say(`let ${gone} line${gone === 1 ? "" : "s"} go${held ? "; the held line stays" : ""}`);
      return;
    }
    if (target.dataset.map !== undefined) {
      // The thread drawn whole, gathered by the next feature; after the last, the map goes (file-map.ts).
      event.preventDefault();
      const now = mapFeature();
      const next = now === null ? MAP_FEATURES[0] : MAP_FEATURES[MAP_FEATURES.indexOf(now) + 1] ?? null;
      say(showFileMap([...rows].reverse().map(row => row.line), next, hold));
      render();
      return;
    }
    if (target.dataset.load !== undefined) {
      event.preventDefault();
      element?.querySelector<HTMLInputElement>("input[type=file]")?.click();
      return;
    }
    const row = rows[Number(target.dataset.hold ?? target.dataset.add ?? target.dataset.compare)];
    if (!row) return;
    if (target.dataset.compare !== undefined) {
      // ⇆ compares the held line with this row's (it is kept to compare with); again stops,
      // and the line stays kept. The receipt says when comparing kept it, or let an old one go.
      const off = referenceLine() === row.line;
      const keeping = compareWith(off ? "" : row.line);
      say(off ? "not comparing · the line stays kept" : `compared with this line${keepingSaid(keeping)} · walk the thread past it`);
      return;
    }
    if (target.dataset.hold !== undefined) hold(row.line, true, true);
    else addToHeld(row.line);
  });
  element.addEventListener("change", (event) => {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) void file.text().then(text => loadSpwText(text, file.name));
    input.value = "";
  });
  return element;
}

function returnSelection(): string {
  if (!carried) return "";
  const { source, start, end, number, role, token } = carried;
  const selected = Array.from(source.slice(start, end));
  return `<a href="${QUEST}/build#spw64=${toSpw64(source)}&amp;focus=${token}" target="_blank" rel="noopener">Return to Quest · line ${number} · ${escape(role)} <mark>${escape(selected.slice(0, 64).join(""))}${selected.length > 64 ? "…" : ""}</mark></a>`;
}

function render(): void {
  const element = thread();
  if (!element) return;
  const held = getHeldLine();
  const reference = referenceLine();
  const shown = rows.map((row, index) => ({ row, index })).reverse();
  // The number is the one a step says; a row a step passes over has none.
  const steps = steppableRows();
  const stepAt = (row: Row): string => { const place = steps.indexOf(row); return place < 0 ? "·" : String(place + 1); };
  const map = mapFeature();
  // The list keeps its scroll through a render, and then the held row is brought into view.
  const scrolled = element.querySelector("ol")?.scrollTop ?? 0;
  const full = rows.length >= LIMIT ? " · full" : "";
  element.innerHTML = `<summary><span>lines · ${rows.length}${full}</span><span class="spw-talk-acts"><a href="${QUEST}/arcs/" target="_blank" rel="noopener" title="Which shapes of Spw are in season">arcs</a>${rows.length > 1 ? `<button type="button" data-clear-thread title="Let every line go but the held one">clear</button>` : ""}<button type="button" data-map aria-pressed="${map !== null}" title="The file, whole, or gathered by a feature. Again for the next.">${map === "whole" ? "Document map" : map ? `map: ${map}` : "map"}</button><button type="button" data-load title="Load a .spw file (or drop one on the page)">load .spw</button></span><input type="file" accept=".spw,.txt,text/plain" hidden></summary>
    ${returnSelection()}
    <ol>${shown.map(({ row, index }, at) => {
      // A row says where it came from once, where a run from one place begins.
      const from = row.from !== "typed" && shown[at - 1]?.row.from !== row.from ? `<span>${escape(row.from)}</span>` : "";
      const kept = keptOf(row.line);
      const compared = row.line === reference;
      const current = row.line === held;
      return `<li${current ? ' aria-current="true"' : ""}${kept ? ` data-kept style="--perspective: ${perspectiveOf(kept.color)}"` : ""}><button type="button" data-hold="${index}" title="Hold line ${at + 1}: ${escape(row.line)}"><span class="spw-row-idx">${stepAt(row)}</span><code>${rowCode(row.line)}</code>${from}</button><button type="button" data-compare="${index}" aria-pressed="${compared}" title="${compared ? "Stop comparing with this line" : "Compare the held line with this one"}" aria-label="${compared ? "Stop comparing" : "Compare with this line"}">⇆</button><button type="button" data-add="${index}" title="Add it to the held line's body" aria-label="Add to the held line">+</button>${current ? heldArc(row.line) : ""}</li>`;
    }).join("")}</ol>`;
  const list = element.querySelector("ol");
  const current = list?.querySelector<HTMLElement>("li[aria-current]");
  if (list) {
    list.scrollTop = scrolled;
    if (current) {
      const row = current.getBoundingClientRect();
      const box = list.getBoundingClientRect();
      if (row.top < box.top || row.bottom > box.bottom) list.scrollTop += row.top - box.top - (box.height - row.height) / 2;
    }
  }
  renderStepper();
}

export function initSpwTalk(): void {
  if (document.querySelector("#spw-talk")) return;
  initFileMap();
  initTreeTrail();
  initHandFeel();
  initStageMarks();
  initSpwCompare();
  onKept(() => render());
  onHeldLine((line, before) => {
    // An edit that keeps the line's concept (a slot taken, a part dropped on
    // the canvas) rewrites its row where it stands, so a file's lines keep
    // their order while each is worked; a new concept is a new row.
    const row = rows.findIndex(each => each.line === before);
    const joins = !holding && Boolean(line) && !rows.some(each => each.line === line);
    if (joins) carried = null;
    if (joins && row >= 0 && !isConceptMove(before, line)) {
      rows = rows.map((each, index) => (index === row ? { ...each, line } : each));
      trailLineEdited(before, line);
      keep();
    } else if (joins) {
      // A line the thread holds already keeps its place: the order is the one walked.
      add(line, "typed");
    }
    render();
    // The corner strip counted the thread before this line was in it (held-line.ts draws it first): count again.
    if (joins) redrawHeldExpressions();
  });
  // A script carried by a link: #spw64=<base64url>, read once and taken off the address.
  const match = /^#spw64=([A-Za-z0-9_-]+)(?:&focus=([^&]*))?$/.exec(window.location.hash);
  if (match) {
    let keepSnippetAddress = false;
    try {
      const { source: text, snippet } = readQuestSnippet(fromSpw64(match[1]));
      const loaded = loadSpwText(text, "a link", { snippet, focus: snippet ? undefined : match[2] });
      keepSnippetAddress = Boolean(loaded && snippet);
      // A shot sent from attention.productions plays as its dailies.
      const sent = readSentShot(text);
      if (sent) rollDailies(sent);
    } catch {
      say("the link's script could not be read");
    }
    if (!keepSnippetAddress) history.replaceState(history.state, "", window.location.pathname + window.location.search);
  } else if (getHeldLine()) {
    add(getHeldLine(), "typed");
  }
  // A .spw file dropped anywhere on the page.
  document.addEventListener("dragover", (event) => {
    if ([...(event.dataTransfer?.items ?? [])].some(item => item.kind === "file")) event.preventDefault();
  });
  document.addEventListener("drop", (event) => {
    const file = event.dataTransfer?.files?.[0];
    if (!file || !/\.(spw|txt)$/i.test(file.name) && file.type !== "text/plain") return;
    event.preventDefault();
    void file.text().then(text => loadSpwText(text, file.name));
  });
  render();
}
