// The debug tool: behavior, and what it leaves. Two faces on one switch, as
// the Spw window has line | steps:
//   happened  the last run in full, then what happened this visit (happened.ts)
//   kept      what the canvas keeps, by reach, with forget (kept.ts)
import { assignSpwashiCallbacks } from "../../spwashi/callbacks";
import { onLedger } from "../../ui/effect-ledger";
import { initHappened, paintHappened } from "./happened";
import { clearKeptSaid, initKept, paintKept } from "./kept";

type Face = "happened" | "kept";
let face: Face = "happened";

const faces = () => [...document.querySelectorAll<HTMLButtonElement>("[data-action=debug-face]")];

/** Paint the face shown. Cheap; only while the tool is open. */
export function paintDebug(): void {
  if (document.body.dataset.mode !== "debug") return;
  faces().forEach(button => button.setAttribute("aria-pressed", String(button.dataset.face === face)));
  const happened = document.querySelector<HTMLElement>("[data-role=happened]");
  const kept = document.querySelector<HTMLElement>("[data-role=memory]");
  if (happened) happened.hidden = face !== "happened";
  if (kept) kept.hidden = face !== "kept";
  if (face === "happened") paintHappened();
  else paintKept();
}

export function initializeDebugMode(): void {
  initHappened();
  initKept();
  faces().forEach(button => {
    button.addEventListener("click", () => {
      face = button.dataset.face === "kept" ? "kept" : "happened";
      clearKeptSaid();
      paintDebug();
    });
  });
  assignSpwashiCallbacks({
    onDebugMode: () => {
      clearKeptSaid();
      paintDebug();
      faces().find(button => button.dataset.face === face)?.focus();
    },
  });
  onLedger(() => {
    if (face === "happened") paintDebug();
  });
  // Another tab keeps or forgets: show it.
  window.addEventListener("storage", () => {
    if (face === "kept") paintDebug();
  });
}
