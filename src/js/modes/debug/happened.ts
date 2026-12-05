// Debug's "happened" face: the last run in full (each stage, what it changed
// and what it gave out, and the canvas's parameters one fold down), then what
// happened this visit, newest first (ui/effect-ledger.ts). A run there keeps
// its stages only when the Spw window's switch said steps as it ran.
import type { AnyPrecipitate } from "spw-workbench/runtime";
import { ensureSpwashiInterface } from "../../spwashi/interface";
import { getSpwashiParameters } from "../../spwashi/parameters";
import { ledgerEntries } from "../../ui/effect-ledger";
import { agoOf, type LedgerEntry } from "../../../ts/memory/ledger";

const RAW_LIMIT = 4000;
let chosen = -1;
let chosenSource = "";

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);

const panel = () => document.querySelector<HTMLElement>("[data-role=happened]");

const stepsChosen = (): boolean =>
  document.querySelector('[data-action="spw-trace"][data-trace="on"]')?.getAttribute("aria-pressed") === "true";

function rawOf(precipitate: AnyPrecipitate): string {
  const output = precipitate.output;
  const shown = typeof output === "string" ? output : JSON.stringify(output, null, 2) ?? "";
  return shown.length > RAW_LIMIT ? `${shown.slice(0, RAW_LIMIT)}\n…` : shown;
}

function lastRunHtml(): string {
  const run = ensureSpwashiInterface().workbench?.getLatestRun() ?? null;
  if (!run) return `<p class="debug-none">no run yet: run a line in the Spw window and its stages show here</p>`;
  if (run.source !== chosenSource) {
    chosenSource = run.source;
    chosen = run.precipitates.length - 1;
  }
  const stages = run.precipitates.map((item, index) =>
    `<button type="button" data-stage="${index}" aria-pressed="${index === chosen}" title="${escape(String(item.delta ?? ""))}">${escape(String(item.stage))}</button>`).join("");
  const picked = run.precipitates[chosen];
  const issues = run.result.success ? 0 : run.result.issues.length;
  return `<section class="debug-run" aria-label="the last run">
    <h3>the last run${issues ? ` · ${issues} issue${issues === 1 ? "" : "s"}` : ""}</h3>
    <code class="debug-line">${escape(run.source)}</code>
    <div class="debug-stages" role="group" aria-label="its stages">${stages}</div>
    ${picked ? `<p class="debug-delta">${escape(String(picked.stage))}: ${escape(String(picked.delta ?? ""))}</p><pre class="debug-raw">${escape(rawOf(picked))}</pre>` : ""}
    <details class="debug-parameters"><summary>the canvas's parameters</summary><pre>${escape(JSON.stringify(getSpwashiParameters(), null, 2) ?? "")}</pre></details>
  </section>`;
}

function entryHtml(entry: LedgerEntry, now: number): string {
  const head = `<span class="debug-when">${agoOf(entry.at, now)}</span><span class="debug-tool">@${escape(entry.tool)}</span><span class="debug-said">${escape(entry.said)}</span>`;
  if (!entry.stages?.length) return `<li>${head}</li>`;
  const stages = entry.stages.map(stage => `<li><span class="debug-tool">${escape(stage.stage)}</span> ${escape(stage.delta)}</li>`).join("");
  return `<li><details><summary>${head}</summary><ul class="debug-entry-stages">${stages}</ul></details></li>`;
}

function visitHtml(): string {
  const entries = ledgerEntries();
  const now = Date.now();
  const depth = stepsChosen()
    ? "steps are on: each run keeps its stages here"
    : "steps are off: a run keeps only its line here; choose steps in the Spw window to keep its stages";
  const list = entries.length
    ? `<ol class="debug-ledger">${entries.map(entry => entryHtml(entry, now)).join("")}</ol>`
    : `<p class="debug-none">nothing yet: runs, kept filters, rewrites, arrangements and reflexes show here as they happen</p>`;
  return `<section class="debug-visit" aria-label="this visit"><h3>this visit</h3><p class="debug-depth">${depth}</p>${list}</section>`;
}

export function paintHappened(): void {
  const element = panel();
  if (!element) return;
  // A fold the reader opened stays open across a repaint.
  const open = new Set([...element.querySelectorAll<HTMLDetailsElement>("details[open] > summary")].map(summary => summary.textContent));
  element.innerHTML = lastRunHtml() + visitHtml();
  element.querySelectorAll<HTMLDetailsElement>("details").forEach(fold => {
    if (open.has(fold.querySelector("summary")?.textContent ?? "")) fold.open = true;
  });
}

export function initHappened(): void {
  panel()?.addEventListener("click", (event) => {
    const button = (event.target as Element | null)?.closest<HTMLButtonElement>("[data-stage]");
    if (!button) return;
    chosen = Number(button.dataset.stage);
    paintHappened();
    panel()?.querySelector<HTMLButtonElement>(`[data-stage="${chosen}"]`)?.focus();
  });
}
