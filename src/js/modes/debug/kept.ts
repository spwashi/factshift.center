// Debug's "kept" face: what this canvas keeps, by how far it reaches. This
// visit holds the registers runs write, remembered part cells (`part` lens),
// and active semantic contours (session-context.ts, contour-memory.ts); this
// page holds what was saved for the address; this browser holds what was made
// here and how the canvas is liked (ts/memory/catalog.ts names each). Every
// row says how much it holds, and forget lets it go on a second press. What
// happened to leave these is the other face (happened.ts).
import { ensureSpwashiInterface } from "../../spwashi/interface";
import { forgetGroup, forgetRow, readMemory, type MemoryGroup, type MemoryRow } from "../../../ts/memory/catalog";
import { formatEvictionSummary, formatMemoryPressure } from "../../../ts/spw/register-memory";
import {
  forgetSessionParts,
  forgetSessionRegisters,
  sessionPartKeys,
  sessionRegisterPressure,
  settleSessionRegisters,
} from "../../../ts/spw/session-context";
import { getHeldLine } from "../spw/held-line";
import { getCurrentSpwPath, getSpwNode } from "../spw/spw-tree";
import { pressedTwice } from "../../ui/press-twice";
import { escapeHtml } from "./text";

const REACHES: Array<[MemoryGroup | "visit", string, string]> = [
  ["visit", "this visit", "clears on reload"],
  ["page", "this page", "saved nodes, frames & prompt (!clear)"],
  ["made", "authored corpus", "threads, keeps & .spw files (!clear-docs)"],
  ["habit", "instrument habits", "look, .spw settings, pinch & gestures (!reset)"],
  ["other", "also kept", "other addresses or keys"],
];
const VISIT_ID = "visit:registers";
const VISIT_PARTS_ID = "visit:parts";
const VISIT_CONTOURS_ID = "visit:contours";

let shown: MemoryRow[] = [];

function pageKey(): string {
  return ensureSpwashiInterface().storage.parameterKey || "";
}

function activeSource(): string {
  const path = getCurrentSpwPath();
  const doc = path ? getSpwNode(path)?.source : "";
  if (doc && doc.trim()) return doc;
  const runSource = ensureSpwashiInterface().workbench?.getLatestRun()?.source;
  if (runSource && runSource.trim()) return runSource;
  return getHeldLine() || "";
}

function panel(): HTMLElement | null {
  return document.querySelector<HTMLElement>("[data-role=memory]");
}

function say(text: string): void {
  const said = document.querySelector<HTMLOutputElement>("[data-role=memory-said]");
  if (said) said.textContent = text;
}

const countWord = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

function rowHtml(id: string, what: string, amount: string, extraAction = ""): string {
  const forgetBtn = `<button type="button" data-forget="${escapeHtml(id)}" aria-label="Forget ${escapeHtml(what)}" title="Forget ${escapeHtml(what)}">forget</button>`;
  const actions = extraAction ? `<span class="memory-actions">${extraAction}${forgetBtn}</span>` : forgetBtn;
  return `<li><span class="memory-what">${escapeHtml(what)}</span><span class="memory-amount">${escapeHtml(amount)}</span>${actions}</li>`;
}

function visitRows(): string[] {
  const items: string[] = [];
  const workbench = ensureSpwashiInterface().workbench;
  const pressure = sessionRegisterPressure();
  if (pressure && pressure.cells) {
    const trim = pressure.overBudget || pressure.evictableFacetCells > 0
      ? `<button type="button" data-trim-memory aria-label="Enforce visit register memory budget" title="Enforce visit register memory budget">trim</button>`
      : "";
    items.push(rowHtml(VISIT_ID, "registers kept between runs", formatMemoryPressure(pressure), trim));
  }
  const source = activeSource();
  const partKeys = sessionPartKeys();
  if (partKeys.length) {
    const stale = source && workbench?.staleParts ? workbench.staleParts(source).length : 0;
    const amount = stale ? `${countWord(partKeys.length, "part", "parts")} · ${stale} stale` : countWord(partKeys.length, "part", "parts");
    items.push(rowHtml(VISIT_PARTS_ID, "parts remembered in register bank", amount));
  }
  const contours = workbench?.contours?.active() ?? [];
  if (contours.length) {
    const stale = source ? workbench?.contours?.stale(source).length ?? 0 : 0;
    const amount = stale ? `${countWord(contours.length, "contour", "contours")} · ${stale} stale` : countWord(contours.length, "contour", "contours");
    items.push(rowHtml(VISIT_CONTOURS_ID, "expanded semantic contours", amount));
  }
  return items;
}

/** Paint the face from what is kept now. Cheap; mode-debug.ts calls it while the face is shown. */
export function paintKept(): void {
  const element = panel();
  if (!element) return;
  let reading: ReturnType<typeof readMemory> | null = null;
  try {
    reading = readMemory(window.localStorage, pageKey());
  } catch {
    // The visit can still hold registers when browser storage is unavailable.
  }
  const visit = visitRows();
  shown = reading?.rows ?? [];
  const otherPages = reading?.otherPages;
  if (otherPages?.items) {
    shown = [...shown, { id: "other-pages", group: "other", what: `kept for ${otherPages.pages} other ${otherPages.pages === 1 ? "page" : "pages"}`, amount: `${otherPages.items} ${otherPages.items === 1 ? "thing" : "things"}`, keys: otherPages.keys }];
  }
  const sections = REACHES.map(([group, heading, note]) => {
    const items = group === "visit"
      ? visit
      : shown.filter(row => row.group === group).map(row => rowHtml(row.id, row.what, row.amount));
    if (!items.length) return "";
    const clearLayer = `<button type="button" data-forget-group="${escapeHtml(group)}" title="Forget everything in ${escapeHtml(heading)}">forget layer</button>`;
    return `<section class="memory-reach"><div class="memory-reach-head"><h3>${heading} <small>${escapeHtml(note)}</small></h3>${clearLayer}</div><ul>${items.join("")}</ul></section>`;
  }).join("");
  const intro = `<p class="memory-intro">Five memory strata: live stage (!empty), this visit (clears on reload), this page (!clear), authored corpus (!clear-docs), and instrument habits (!reset).</p>`;
  const unavailable = reading ? "" : `<p class="memory-none">Browser storage is unavailable; visit registers can still be used.</p>`;
  element.innerHTML = intro + unavailable + (sections || (reading ? `<p class="memory-none">nothing kept yet: lines held, nodes saved and choices made show here</p>` : ""));
}

function forget(id: string): void {
  if (id === VISIT_ID) {
    forgetSessionRegisters();
    say("forgot the registers this visit kept; the next run starts empty");
    paintKept();
    return;
  }
  if (id === VISIT_PARTS_ID) {
    const removed = forgetSessionParts();
    say(`forgot ${countWord(removed, "remembered part", "remembered parts")}; run registers stay`);
    paintKept();
    return;
  }
  if (id === VISIT_CONTOURS_ID) {
    ensureSpwashiInterface().workbench?.contours?.clear();
    say("cleared active semantic contours for this visit");
    paintKept();
    return;
  }
  const row = shown.find(candidate => candidate.id === id);
  if (!row) return;
  try {
    forgetRow(window.localStorage, row);
  } catch {
    say("could not forget this: browser storage is unavailable");
    return;
  }
  say(`forgot ${row.what} (${row.amount}); the canvas lets go of it at the next reload`);
  paintKept();
}

function forgetLayer(group: MemoryGroup | "visit"): void {
  if (group === "visit") {
    forgetSessionRegisters();
    forgetSessionParts();
    ensureSpwashiInterface().workbench?.contours?.clear();
    say("forgot this visit's registers, remembered parts, and active contours");
    paintKept();
    return;
  }
  try {
    const removed = forgetGroup(window.localStorage, shown, group);
    say(`forgot ${countWord(removed.length, "key", "keys")} in ${group}; reload or redraw to settle`);
  } catch {
    say("could not forget this layer: browser storage is unavailable");
    return;
  }
  paintKept();
}

export function initKept(): void {
  const element = panel();
  // Forget asks twice: the first press says what it will forget, the second does it.
  element?.addEventListener("click", (event) => {
    const trim = (event.target as Element | null)?.closest<HTMLButtonElement>("[data-trim-memory]");
    if (trim) {
      const summary = formatEvictionSummary(settleSessionRegisters());
      say(summary ? `memory budget enforced: ${summary}` : "within memory budget; nothing dropped");
      paintKept();
      return;
    }
    const layerBtn = (event.target as Element | null)?.closest<HTMLButtonElement>("[data-forget-group]");
    if (layerBtn) {
      const group = layerBtn.dataset.forgetGroup as MemoryGroup | "visit";
      if (!pressedTwice(layerBtn, "forget layer? press again")) {
        say(`press again to forget everything in ${group}`);
        return;
      }
      forgetLayer(group);
      return;
    }
    const button = (event.target as Element | null)?.closest<HTMLButtonElement>("[data-forget]");
    if (!button) return;
    if (!pressedTwice(button, "forget? press again")) {
      const what = button.closest("li")?.querySelector(".memory-what")?.textContent ?? "this";
      say(`press forget again to forget ${what}`);
      return;
    }
    const index = [...element.querySelectorAll<HTMLButtonElement>("[data-forget]")].indexOf(button);
    forget(button.dataset.forget ?? "");
    const remaining = [...element.querySelectorAll<HTMLButtonElement>("[data-forget]")];
    (remaining[Math.min(index, remaining.length - 1)] ?? document.querySelector<HTMLButtonElement>('[data-action="debug-face"][data-face="kept"]'))?.focus({ preventScroll: true });
  });
}

export const clearKeptSaid = (): void => say("");
