// The last run as one line per stage, the address beside it, the raw record one fold down.
import type { AnyPrecipitate } from "spw-workbench/runtime";
import { assignSpwashiCallbacks } from "../../spwashi/callbacks";
import { ensureSpwashiInterface } from "../../spwashi/interface";
import { getSpwashiParameters } from "../../spwashi/parameters";
import type { FactshiftParameters } from "../../../ts/types/global";

export function paintDebug(): void {
  const stages = document.querySelector<HTMLElement>("[data-role=debug-stages]");
  const address = document.querySelector<HTMLElement>("[data-role=debug-address]");
  const raw = document.querySelector<HTMLElement>("#output");
  const again = document.querySelector<HTMLButtonElement>("[data-action=debug-again]");
  const run = ensureSpwashiInterface().workbench?.getLatestRun() ?? null;
  const parameters = getSpwashiParameters();
  if (address) address.textContent = addressLine(parameters);
  if (again) again.disabled = !run?.source;
  if (raw && raw.dataset.source !== (run?.source ?? "")) {
    delete raw.dataset.stage;
    raw.dataset.source = run?.source ?? "";
    raw.textContent = JSON.stringify(parameters, null, 2);
  }
  if (stages) {
    stages.replaceChildren();
    for (const precipitate of run?.precipitates ?? []) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = precipitate.stage;
      button.title = precipitate.delta;
      button.addEventListener("click", () => showStage(precipitate));
      stages.appendChild(button);
    }
    const last = stages.querySelector("button:last-of-type");
    if (last) last.setAttribute("aria-pressed", "true");
  }
  if (raw && !raw.dataset.stage) raw.textContent = JSON.stringify(parameters, null, 2);
}

export function initializeDebugMode(): void {
  const again = document.querySelector<HTMLButtonElement>("[data-action=debug-again]");
  again?.addEventListener("click", () => {
    const workbench = ensureSpwashiInterface().workbench;
    const source = workbench?.getLatestRun()?.source;
    if (!workbench || !source) return;
    workbench.runSession(source);
    const raw = document.querySelector<HTMLElement>("#output");
    if (raw) delete raw.dataset.stage;
    paintDebug();
  });
  assignSpwashiCallbacks({
    onDebugMode: () => {
      paintDebug();
      document.querySelector<HTMLElement>("[data-role=debug-stages] button")?.focus();
    },
  });
  paintDebug();
}

function showStage(precipitate: AnyPrecipitate): void {
  const raw = document.querySelector<HTMLElement>("#output");
  const fold = raw?.closest("details");
  if (!raw) return;
  raw.dataset.stage = precipitate.stage;
  const output = precipitate.output;
  const shown = typeof output === "string" ? output : JSON.stringify(output, null, 2);
  raw.textContent = [
    precipitate.stage,
    precipitate.delta,
    "",
    shown.length > 4000 ? `${shown.slice(0, 4000)}\n…` : shown,
  ].join("\n");
  if (fold) fold.open = true;
  document.querySelectorAll<HTMLButtonElement>("[data-role=debug-stages] button").forEach(button => {
    button.setAttribute("aria-pressed", String(button.textContent === precipitate.stage));
  });
}

function addressLine(parameters: FactshiftParameters): string {
  const forces = parameters.forces;
  const bits = [
    parameters.mode ? `mode=${parameters.mode}` : "",
    forces?.charge !== undefined ? `charge=${forces.charge}` : "",
    forces?.velocityDecay !== undefined ? `decay=${forces.velocityDecay}` : "",
    forces?.alpha !== undefined ? `alpha=${forces.alpha}` : "",
    parameters.links?.strength !== undefined ? `links=${parameters.links.strength}` : "",
    parameters.nodes?.count !== undefined ? `nodes=${parameters.nodes.count}` : "",
  ];
  return bits.filter(Boolean).join(" ");
}
