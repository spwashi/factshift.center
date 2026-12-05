// What a run did, beside the line it ran: the line stays on the canvas as
// itself, and while the window's switch says steps, the run shows under it
// in plain rows the hand can walk:
//   the stages        a strip; a tap opens what that stage changed
//   the events        in order; a tap or ← → steps them, each lighting the
//                     part of the line it came from
//   the registers     a small table of what was written, and where
//   the issues        in words, by the stage that raised them
//   copy as Spw       the whole run as Spw, to take elsewhere
// (the creator, 2026-11-07: steps did not make sense interactively).
import { OPERATORS } from "./operators";
import type { FactshiftWorkbenchRun } from "../../../ts/types/global";

const LIT_MS = 900;
const NAME_BY_SIGIL = new Map<string, string>(OPERATORS.map(op => [op.sigil, op.name]));

let lastRun: FactshiftWorkbenchRun | null = null;
let chosenStage = -1;
let chosenEvent = -1;

const stepsChosen = (): boolean =>
  document.querySelector('[data-action="spw-trace"][data-trace="on"]')?.getAttribute("aria-pressed") === "true";

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** A value as a person would say it: text in quotes, numbers as they are, a record by its size. */
function say(value: unknown): string {
  if (value === undefined) return "nothing";
  if (value === null) return "empty";
  if (typeof value === "string") return value.length > 40 ? `"${value.slice(0, 39)}…"` : `"${value}"`;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return `${value.length} item${value.length === 1 ? "" : "s"}`;
  if (isRecord(value)) {
    if (typeof value.kind === "string") return `a ${value.kind}`;
    if ("value" in value) return say(value.value);
    return `${Object.keys(value).length} fields`;
  }
  return String(value);
}

type RunEvent = FactshiftWorkbenchRun["events"][number];

/** What an event names: its label, else its key when the key is a word. */
const nameOf = (event: RunEvent): string => {
  const label = (event.semanticFrames as { label?: string } | undefined)?.label;
  if (label) return label;
  return /^[\w.-]+$/.test(String(event.key ?? "")) ? String(event.key) : "";
};

/** A register by the name a person wrote for it: the label of the event that wrote it, else its key. */
function registerName(run: FactshiftWorkbenchRun, key: string): string {
  const writer = run.events.find(event => String(event.key) === key && nameOf(event));
  return writer ? nameOf(writer) : /^[\w.-]+$/.test(key) ? key : "unnamed";
}

function eventWords(event: RunEvent): string {
  const name = nameOf(event);
  const op = event.operator ? `${event.operator} ` : "";
  const role = event.registerRole ? ` · ${event.registerRole}` : "";
  return `${op}${name || "the line"} · ${event.kind} ${say(event.value)}${role}`;
}

/** Light the part of the line an event came from: its named node, else the line's word. */
function light(event: RunEvent): void {
  const name = nameOf(event);
  const groups = [...document.querySelectorAll<SVGGElement>('g.node-group[data-node-id^="anatomy:"]')];
  const bare = (text: string) => text.replace(/^[~?!*.^#@&=%$]+/, "").replace(/^[([<{]|[)\]>}]$/g, "");
  const node = (name && groups.find(group => bare(group.dataset.nodeName ?? "") === name))
    || groups.find(group => group.dataset.nodeId === "anatomy:word");
  if (!node) return;
  node.dataset.operatorPlay = NAME_BY_SIGIL.get(String(event.operator ?? "")) ?? "ground";
  setTimeout(() => delete node.dataset.operatorPlay, LIT_MS);
}

function panel(): HTMLElement | null {
  let element = document.querySelector<HTMLElement>("#spw-steps");
  if (element) return element;
  const container = document.querySelector("#spw-container");
  if (!container) return null;
  element = document.createElement("section");
  element.id = "spw-steps";
  element.setAttribute("aria-label", "What the run did");
  element.hidden = true;
  container.append(element);
  element.addEventListener("click", (event) => {
    const target = (event.target as Element | null)?.closest<HTMLElement>("[data-stage], [data-event], [data-steps-copy]");
    if (!target || !lastRun) return;
    if (target.dataset.stepsCopy !== undefined) {
      void navigator.clipboard?.writeText(lastRun.projectionSpw)
        .then(() => (target.textContent = "copied"), () => (target.textContent = "copy refused"));
      return;
    }
    if (target.dataset.stage) chosenStage = Number(target.dataset.stage);
    if (target.dataset.event) chosenEvent = Number(target.dataset.event);
    render();
    if (target.dataset.event && lastRun.events[chosenEvent]) light(lastRun.events[chosenEvent]);
    element?.querySelector<HTMLElement>(`[data-event="${chosenEvent}"]`)?.focus();
  });
  element.addEventListener("keydown", (event) => {
    if (!lastRun?.events.length || !(event.target as Element | null)?.closest("[data-event]")) return;
    const step = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : event.key === "ArrowUp" || event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    event.stopPropagation();
    chosenEvent = Math.max(0, Math.min(lastRun.events.length - 1, chosenEvent + step));
    render();
    light(lastRun.events[chosenEvent]);
    element?.querySelector<HTMLElement>(`[data-event="${chosenEvent}"]`)?.focus();
  });
  // The window's switch shows or puts away the steps at once, for the last run.
  document.addEventListener("click", (event) => {
    if ((event.target as Element | null)?.closest('[data-action="spw-trace"]')) requestAnimationFrame(render);
  });
  return element;
}

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);

function render(): void {
  const element = panel();
  if (!element) return;
  const run = lastRun;
  element.hidden = !run || !stepsChosen();
  if (!run || element.hidden) return;
  const stages = run.precipitates.map(item => String(item.stage));
  if (chosenStage < 0 || chosenStage >= stages.length) chosenStage = stages.length - 1;
  const delta = (run.precipitates[chosenStage] as { delta?: unknown } | undefined)?.delta;
  // The visit keeps what earlier runs wrote (session-context.ts): this run's
  // registers come first, then the ones kept from before, said as such.
  const written = new Set(run.events.map(event => String(event.key)));
  const registers = Object.entries((run.result as { runtime?: { registers?: { entries?: Record<string, unknown> } } }).runtime?.registers?.entries ?? {})
    .map(([key, entry]) => ({ key, entry, kept: !written.has(key) }))
    .sort((a, b) => Number(a.kept) - Number(b.kept));
  // A run that failed carries its issues; one that succeeded has none.
  const issues = (run.result as { issues?: Array<{ stage: string; message: string }> }).issues ?? [];
  element.innerHTML = `
    <div class="steps-head"><span>${run.result.success ? "read" : `${issues.length} issue${issues.length === 1 ? "" : "s"}`}</span><button type="button" data-steps-copy>copy as Spw</button></div>
    <ol class="steps-stages" aria-label="Stages">${stages.map((stage, index) => `<li><button type="button" data-stage="${index}" aria-pressed="${index === chosenStage}">${escape(stage)}</button></li>`).join("")}</ol>
    <p class="steps-delta">${escape(typeof delta === "string" ? delta : delta === undefined ? "" : say(delta))}</p>
    ${run.events.length
      ? `<ol class="steps-events" aria-label="Events, in order">${run.events.map((event, index) => `<li><button type="button" data-event="${index}" aria-pressed="${index === chosenEvent}">${escape(eventWords(event))}</button></li>`).join("")}</ol>`
      : `<p class="steps-none">nothing written: the run read the line and kept no register</p>`}
    ${registers.length ? `<table class="steps-registers"><tbody>${registers.map(({ key, entry, kept }) => `<tr${kept ? " data-kept" : ""}><th scope="row">${escape(registerName(run, key))}</th><td>${escape(say(entry))}${kept ? ` <span class="steps-kept">· kept from an earlier run</span>` : ""}</td></tr>`).join("")}</tbody></table>` : ""}
    ${issues.length ? `<ul class="steps-issues">${issues.map(issue => `<li><span>${escape(issue.stage)}</span> ${escape(issue.message)}</li>`).join("")}</ul>` : ""}`;
}

/** Keep the run and show its steps when the switch asks for them. */
export function showRunSteps(run: FactshiftWorkbenchRun): void {
  lastRun = run;
  chosenStage = -1;
  chosenEvent = -1;
  render();
}
