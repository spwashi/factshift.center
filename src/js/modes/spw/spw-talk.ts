// The lines a conversation has held, in the Spw window: each line run, each
// expression of a .spw file loaded, each script a link carried here, newest
// first. Folded to one row ("lines · n") until opened. A row's verbs build on
// the context: a tap holds that line again; + adds it into the held line's
// body, so what was said becomes part of what is said next; ↗ opens it in
// spw.quest's editor. A .spw file comes in by the load button or by a drop
// anywhere on the page, a script by a link's #spw64= fragment (base64url, so
// it never reaches a server); each top-level expression becomes a row, and
// the first is held. The thread is kept in this browser.
import { getHeldLine, onHeldLine, setHeldLine } from "./held-line";
import { editLine } from "./line-anatomy";
import { MAP_FEATURES, initFileMap, mapFeature, showFileMap } from "./file-map";

type Row = { line: string; from: string };

const KEY = "factshift.talk";
const LIMIT = 40;
const QUEST = "https://spw.quest/build";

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

/** A .spw text's top-level expressions: a line at depth zero, or a block until its braces close. */
export function topLevelExpressions(text: string): string[] {
  const out: string[] = [];
  let current = "";
  let depth = 0;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!current && (!line || line.startsWith("//"))) continue;
    current = current ? `${current} ${line}` : line;
    for (const char of line) {
      if (char === "{" || char === "[" || char === "(") depth += 1;
      else if (char === "}" || char === "]" || char === ")") depth = Math.max(0, depth - 1);
    }
    if (depth === 0) {
      out.push(current.replace(/\s+/g, " ").replace(/([{[(])\s+/g, "$1").replace(/\s+([}\])])/g, "$1"));
      current = "";
    }
  }
  if (current.trim()) out.push(current.trim());
  return out;
}

function add(line: string, from: string): void {
  const text = line.trim();
  if (!text) return;
  if (rows[rows.length - 1]?.line === text) return;
  rows = [...rows.filter(row => row.line !== text), { line: text, from }].slice(-LIMIT);
  keep();
}

function hold(line: string): void {
  holding = true;
  setHeldLine(line);
  holding = false;
  render();
}

/** Load a .spw text: every top-level expression becomes a row, and the first is held. */
export function loadSpwText(text: string, from: string): number {
  const expressions = topLevelExpressions(text);
  if (!expressions.length) return 0;
  for (const expression of [...expressions].reverse()) add(expression, from);
  // The file's frame header (#>name) and annotations (#:) name it; its first expression with content is held.
  hold(expressions.find(expression => !/^#[>:]/.test(expression)) ?? expressions[0]);
  const thread = document.querySelector<HTMLDetailsElement>("#spw-talk");
  if (thread) thread.open = true;
  say(`${expressions.length} from ${from}`);
  return expressions.length;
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

function thread(): HTMLDetailsElement | null {
  let element = document.querySelector<HTMLDetailsElement>("#spw-talk");
  if (element) return element;
  const container = document.querySelector("#spw-container");
  if (!container) return null;
  element = document.createElement("details");
  element.id = "spw-talk";
  container.append(element);
  element.addEventListener("click", (event) => {
    const target = (event.target as Element | null)?.closest<HTMLElement>("[data-hold], [data-add], [data-quest], [data-load], [data-map]");
    if (!target) return;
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
    const row = rows[Number(target.dataset.hold ?? target.dataset.add ?? target.dataset.quest)];
    if (!row) return;
    if (target.dataset.hold !== undefined) hold(row.line);
    else if (target.dataset.add !== undefined) addToHeld(row.line);
    else window.open(`${QUEST}#spw64=${toSpw64(row.line)}`, "_blank", "noopener");
  });
  element.addEventListener("change", (event) => {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) void file.text().then(text => loadSpwText(text, file.name));
    input.value = "";
  });
  return element;
}

function render(): void {
  const element = thread();
  if (!element) return;
  const held = getHeldLine();
  const shown = rows.map((row, index) => ({ row, index })).reverse();
  const map = mapFeature();
  element.innerHTML = `<summary><span>lines · ${rows.length}</span><span class="spw-talk-acts"><button type="button" data-map aria-pressed="${map !== null}" title="Draw the thread whole, gathered by a feature; again for the next">${map ? `map: ${map}` : "map"}</button><button type="button" data-load title="Load a .spw file (or drop one on the page)">load .spw</button></span><input type="file" accept=".spw,.txt,text/plain" hidden></summary>
    <ol>${shown.map(({ row, index }) => `<li${row.line === held ? ' aria-current="true"' : ""}><button type="button" data-hold="${index}" title="Hold this line"><code>${escape(row.line)}</code>${row.from !== "typed" ? `<span>${escape(row.from)}</span>` : ""}</button><button type="button" data-add="${index}" title="Add it to the held line's body" aria-label="Add to the held line">+</button><button type="button" data-quest="${index}" title="Open it in spw.quest's editor" aria-label="Open in spw.quest">↗</button></li>`).join("")}</ol>`;
}

export function initSpwTalk(): void {
  if (document.querySelector("#spw-talk")) return;
  initFileMap();
  onHeldLine((line) => {
    if (!holding) add(line, "typed");
    render();
  });
  // A script carried by a link: #spw64=<base64url>, read once and taken off the address.
  const match = /^#spw64=([A-Za-z0-9_-]+)$/.exec(window.location.hash);
  if (match) {
    try {
      loadSpwText(fromSpw64(match[1]), "a link");
    } catch {
      say("the link's script could not be read");
    }
    history.replaceState(history.state, "", window.location.pathname + window.location.search);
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
