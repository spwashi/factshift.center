// The remember tool: what this canvas keeps, by how far it reaches. This visit
// holds the registers runs write (session-context.ts); this page holds what
// was saved for the address; this browser holds what was made here and how the
// canvas is liked (ts/memory/catalog.ts names each). Every row says how much it
// holds, and forget lets it go on a second press. The tool keeps the `debug`
// mode id, so an older ?mode=debug still opens it (modes/sigils.ts labels it).
import { assignSpwashiCallbacks } from "../../spwashi/callbacks";
import { ensureSpwashiInterface } from "../../spwashi/interface";
import { forgetRow, readMemory, type MemoryGroup, type MemoryRow } from "../../../ts/memory/catalog";
import { forgetSessionRegisters, sessionMemory } from "../../../ts/spw/session-context";

const REACHES: Array<[MemoryGroup | "visit", string]> = [
  ["visit", "this visit"],
  ["page", "this page"],
  ["made", "made in this browser"],
  ["habit", "how you like the canvas"],
  ["other", "also kept"],
];
const SURE_MS = 4000;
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
  return `<li><span class="memory-what">${escape(what)}</span><span class="memory-amount">${escape(amount)}</span><button type="button" data-forget="${escape(id)}" title="Forget ${escape(what)}">forget</button></li>`;
}

/** Paint the panel from what is kept now. Cheap; only while the tool is open. */
export function paintMemory(): void {
  const element = panel();
  if (!element || document.body.dataset.mode !== "debug") return;
  const { rows, otherPages } = readMemory(window.localStorage, pageKey());
  const visit = sessionMemory();
  shown = rows;
  if (otherPages.items) {
    shown = [...rows, { id: "other-pages", group: "other", what: `kept for ${otherPages.pages} other ${otherPages.pages === 1 ? "page" : "pages"}`, amount: `${otherPages.items} ${otherPages.items === 1 ? "thing" : "things"}`, keys: otherPages.keys }];
  }
  const sections = REACHES.map(([group, heading]) => {
    const items = group === "visit"
      ? (visit && visit.cells ? [rowHtml(VISIT_ID, "registers kept between runs", `${visit.cells} of ${visit.maxCells}`)] : [])
      : shown.filter(row => row.group === group).map(row => rowHtml(row.id, row.what, row.amount));
    return items.length ? `<section class="memory-reach"><h3>${heading}</h3><ul>${items.join("")}</ul></section>` : "";
  }).join("");
  element.innerHTML = sections || `<p class="memory-none">nothing kept yet: lines held, nodes saved and choices made show here</p>`;
}

function forget(id: string): void {
  if (id === VISIT_ID) {
    forgetSessionRegisters();
    say("forgot the registers this visit kept; the next run starts empty");
    paintMemory();
    return;
  }
  const row = shown.find(candidate => candidate.id === id);
  if (!row) return;
  forgetRow(window.localStorage, row);
  say(`forgot ${row.what} (${row.amount}); the canvas lets go of it at the next reload`);
  paintMemory();
}

export function initializeRememberMode(): void {
  const element = panel();
  // Forget asks twice: the first press says what it will forget, the second does it.
  element?.addEventListener("click", (event) => {
    const button = (event.target as Element | null)?.closest<HTMLButtonElement>("[data-forget]");
    if (!button) return;
    if (button.dataset.sure !== "1") {
      button.dataset.sure = "1";
      button.textContent = "forget? press again";
      window.setTimeout(() => {
        if (!button.isConnected) return;
        delete button.dataset.sure;
        button.textContent = "forget";
      }, SURE_MS);
      return;
    }
    forget(button.dataset.forget ?? "");
  });
  assignSpwashiCallbacks({
    onDebugMode: () => {
      say("");
      paintMemory();
      panel()?.querySelector<HTMLElement>("button")?.focus();
    },
  });
  // Another tab keeps or forgets: show it.
  window.addEventListener("storage", () => paintMemory());
}
