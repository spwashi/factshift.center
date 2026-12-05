// Debug's "kept" face: what this canvas keeps, by how far it reaches. This
// visit holds the registers runs write (session-context.ts); this page holds
// what was saved for the address; this browser holds what was made here and
// how the canvas is liked (ts/memory/catalog.ts names each). Every row says
// how much it holds, and forget lets it go on a second press. What happened
// to leave these is the other face (happened.ts).
import { ensureSpwashiInterface } from "../../spwashi/interface";
import { forgetRow, readMemory, type MemoryGroup, type MemoryRow } from "../../../ts/memory/catalog";
import { forgetSessionRegisters, sessionMemory } from "../../../ts/spw/session-context";
import { pressedTwice } from "../../ui/press-twice";

const REACHES: Array<[MemoryGroup | "visit", string]> = [
  ["visit", "this visit"],
  ["page", "this page"],
  ["made", "made in this browser"],
  ["habit", "how you like the canvas"],
  ["other", "also kept"],
];
const VISIT_ID = "visit:registers";

let shown: MemoryRow[] = [];

function pageKey(): string {
  return ensureSpwashiInterface().storage.parameterKey || "";
}

function panel(): HTMLElement | null {
  return document.querySelector<HTMLElement>("[data-role=memory]");
}

function say(text: string): void {
  const said = document.querySelector<HTMLOutputElement>("[data-role=memory-said]");
  if (said) said.textContent = text;
}

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);

function rowHtml(id: string, what: string, amount: string): string {
  return `<li><span class="memory-what">${escape(what)}</span><span class="memory-amount">${escape(amount)}</span><button type="button" data-forget="${escape(id)}" aria-label="Forget ${escape(what)}" title="Forget ${escape(what)}">forget</button></li>`;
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
  const visit = sessionMemory();
  shown = reading?.rows ?? [];
  const otherPages = reading?.otherPages;
  if (otherPages?.items) {
    shown = [...shown, { id: "other-pages", group: "other", what: `kept for ${otherPages.pages} other ${otherPages.pages === 1 ? "page" : "pages"}`, amount: `${otherPages.items} ${otherPages.items === 1 ? "thing" : "things"}`, keys: otherPages.keys }];
  }
  const sections = REACHES.map(([group, heading]) => {
    const items = group === "visit"
      ? (visit && visit.cells ? [rowHtml(VISIT_ID, "registers kept between runs", `${visit.cells} of ${visit.maxCells}`)] : [])
      : shown.filter(row => row.group === group).map(row => rowHtml(row.id, row.what, row.amount));
    return items.length ? `<section class="memory-reach"><h3>${heading}</h3><ul>${items.join("")}</ul></section>` : "";
  }).join("");
  const intro = `<p class="memory-intro">This visit clears on reload. Browser saves stay until forgotten or browser data is cleared.</p>`;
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

export function initKept(): void {
  const element = panel();
  // Forget asks twice: the first press says what it will forget, the second does it.
  element?.addEventListener("click", (event) => {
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
