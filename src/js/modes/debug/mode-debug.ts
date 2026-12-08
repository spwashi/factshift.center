// The debug tool: behavior, and what it leaves. Two faces on one switch, as
// the Spw window has line | steps:
//   happened  the last run in full, then what happened this visit (happened.ts)
//   kept      what the canvas keeps, by reach, with forget (kept.ts)
import { assignSpwashiCallbacks } from "../../spwashi/callbacks";
import { onLedger } from "../../ui/effect-ledger";
import { initHappened, paintHappened } from "./happened";
import { clearKeptSaid, initKept, paintKept } from "./kept";
import { debugFaceOf, debugStatus, type DebugFace } from "./status";
import { onTraceSteps, setTraceSteps, traceSteps } from "../spw/trace-choice";

let face: DebugFace = "happened";

const faces = () => [...document.querySelectorAll<HTMLButtonElement>("[data-action=debug-face]")];

/** Paint the face shown. Cheap; only while the tool is open. */
export function paintDebug(): void {
  if (document.body.dataset.mode !== "debug") return;
  const status = document.querySelector<HTMLElement>("[data-role=debug-status]");
  if (status) status.textContent = debugStatus(face);
  faces().forEach(button => button.setAttribute("aria-pressed", String(button.dataset.face === face)));
  const happened = document.querySelector<HTMLElement>("[data-role=happened]");
  const kept = document.querySelector<HTMLElement>("[data-role=memory]");
  if (happened) happened.hidden = face !== "happened";
  if (kept) kept.hidden = face !== "kept";
  const steps = document.querySelector<HTMLElement>("[data-role=debug-steps]");
  if (steps) steps.hidden = face !== "happened" || !traceSteps();
  if (face === "happened") paintHappened();
  else paintKept();
}

function initTraceChoice(): void {
  const choices = [...document.querySelectorAll<HTMLButtonElement>("[data-action=spw-trace]")];
  const show = () => choices.forEach(choice => {
    choice.setAttribute("aria-pressed", String((choice.dataset.trace === "on") === traceSteps()));
  });
  show();
  choices.forEach(choice => {
    choice.addEventListener("click", () => setTraceSteps(choice.dataset.trace === "on"));
  });
  onTraceSteps(() => {
    show();
    paintDebug();
  });
}

export function initializeDebugMode(): void {
  initTraceChoice();
  initHappened();
  initKept();
  faces().forEach(button => {
    button.addEventListener("click", () => {
      face = debugFaceOf(button.dataset.face);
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
