import { getHeldLine, onHeldLine } from "../modes/spw/held-line";
import { inspectLocalReading, previewResource, quantityOf } from "../modes/spw/local-reading";
import { getSelectedNodes, onSelectionChange } from "../simulation/selection";
import { getAllNodes } from "../simulation/nodes/data/selectors/multiple";
import { boundDatum } from "../util/bound-datum";
import type { FactshiftRegion } from "../../ts/types/global";
import { followNodePanel } from "./node-panel";

const format = (value: number) => Number(value.toPrecision(10)).toLocaleString(undefined, { maximumFractionDigits: 10 });
let initialized = false;

export function initLocalInspection(): void {
  if (initialized) return;
  const card = document.querySelector<HTMLDetailsElement>('[data-group="inspect"]');
  const body = card?.querySelector<HTMLElement>(".card-body");
  if (!card || !body) return;
  initialized = true;
  let previous = "";
  let paint = () => {};
  let painted: SVGGElement | undefined;
  const clearPaint = () => {
    if (!painted) return;
    painted.removeAttribute("data-resource-preview");
    painted.style.removeProperty("--resource-coverage");
    painted = undefined;
  };

  const update = () => {
    const line = getHeldLine();
    const selection = getSelectedNodes();
    const key = JSON.stringify([line, selection.map(node => [node.id, node.name, node.span, node.absent])]);
    if (key === previous) return;
    clearPaint();
    paint = () => {};
    previous = key;
    body.replaceChildren();
    const add = (tag: string, text: string) => {
      const element = document.createElement(tag);
      element.textContent = text;
      body.append(element);
      return element;
    };
    const status = card.querySelector('[data-role="inspect-state"]');
    const say = (text: string) => { if (status) status.textContent = text; };
    if (selection.length > 1) {
      say("selection");
      add("p", "Choose one node to inspect its local context.");
      return;
    }
    const selected = selection[0];
    const validSpan = selected?.span && String(selected.id).startsWith("anatomy:") && !selected.absent
      && line.slice(selected.span.start, selected.span.end).trim() === String(selected.name).trim()
      ? selected.span : undefined;
    const reading = !selected || validSpan
      ? inspectLocalReading(line, validSpan)
      : undefined;
    const quantity = reading?.quantity ?? (selected && !reading ? quantityOf(String(selected.name ?? "")) : undefined);
    say(quantity ? quantity.written : reading ? reading.status : selected ? "node" : "line");
    if (!reading && !quantity) {
      add("p", selected ? String(selected.name ?? "Unwritten node") : "Hold an expression or choose a node.");
      return;
    }
    if (reading) {
      add("p", reading.path.join(" › ") || "Held expression").className = "inspection-path";
      if (reading.source.length > 64) {
        const source = document.createElement("details");
        const summary = document.createElement("summary");
        summary.textContent = "Written expression";
        const code = document.createElement("code");
        code.textContent = reading.source;
        source.append(summary, code);
        body.append(source);
      } else if (reading.source !== quantity?.written) add("code", reading.source);
      add("p", `Status: ${reading.status}${reading.mode && reading.mode !== reading.status ? " · mode " + reading.mode : ""}`);
    }
    if (quantity) {
      add("p", `Value: ${quantity.written} · unit: ${quantity.unit || "none"}`);
    }
    if (reading?.comparisonNote) add("p", reading.comparisonNote);
    if (!reading?.comparison) return;
    const comparison = reading.comparison;
    add("p", `Preview in ${comparison.context}: ${comparison.available.written} available, ${comparison.required.written} required.`);
    const conditions = [comparison.basis && `Basis: ${comparison.basis}`,
      comparison.period && `Period: ${comparison.period}`,
      comparison.effect && `Effect: ${comparison.effect}`].filter(Boolean);
    if (conditions.length) add("p", conditions.join(" · "));
    const label = document.createElement("label");
    label.textContent = `Try available (${comparison.available.unit})`;
    const input = document.createElement("input");
    input.type = "number";
    input.min = "0";
    input.step = "any";
    input.value = String(comparison.available.value);
    label.append(input);
    body.append(label);
    let fitInput: HTMLInputElement | undefined;
    if (comparison.fit) {
      const fitLabel = document.createElement("label");
      fitLabel.textContent = "Usable share in this context (%)";
      fitInput = document.createElement("input");
      fitInput.type = "range";
      fitInput.min = "0";
      fitInput.max = "100";
      fitInput.step = "any";
      fitInput.value = String(comparison.fit.value);
      fitLabel.append(fitInput);
      body.append(fitLabel);
    }
    const meter = document.createElement("meter");
    meter.min = 0;
    meter.max = 1;
    meter.setAttribute("aria-label", "Share of requirement covered");
    body.append(meter);
    const result = add("output", "") as HTMLOutputElement;
    result.setAttribute("aria-live", "polite");
    const readPreview = () => {
      const fit = fitInput?.valueAsNumber ?? 100;
      const preview = previewResource(comparison, input.value === "" ? NaN : input.valueAsNumber, fit);
      meter.value = Math.min(1, preview?.coverage ?? 0);
      const owner = getAllNodes().find(node => String(node.id).startsWith("anatomy:") &&
        node.span?.start === comparison.scopeWord.start && node.span?.end === comparison.scopeWord.end);
      paint = () => {
        if (!card.open || document.body.dataset.mode !== "node" || !owner || !preview) {
          clearPaint();
          return;
        }
        const region = [...document.querySelectorAll<SVGGElement>("g.region-group.region-body")]
          .find(group => boundDatum<FactshiftRegion>(group)?.heldBy === owner.id);
        if (region !== painted) clearPaint();
        if (!region) return;
        painted = region;
        region.setAttribute("data-resource-preview", preview.sufficient ? "covered" : "short");
        region.style.setProperty("--resource-coverage", String(Math.min(1, preview.coverage)));
      };
      paint();
      result.textContent = preview
        ? `${fitInput ? format(fit) + "% usable · " : ""}${format(Math.abs(preview.remaining))} ${comparison.available.unit} ${preview.sufficient ? "left" : "short"} · ${format(Math.round(preview.coverage * 1000) / 10)}% of requirement`
        : "Enter a nonnegative amount.";
    };
    input.addEventListener("input", readPreview);
    fitInput?.addEventListener("input", readPreview);
    const reset = add("button", "reset preview") as HTMLButtonElement;
    reset.type = "button";
    reset.onclick = () => {
      input.value = String(comparison.available.value);
      if (fitInput && comparison.fit) fitInput.value = String(comparison.fit.value);
      readPreview();
    };
    add("small", comparison.fit
      ? "Preview only. The written expression and canvas positions stay as they were."
      : "Preview assumes the available quantity is fully usable. The expression is unchanged.");
    readPreview();
  };
  onSelectionChange(update);
  onHeldLine(update);
  card.addEventListener("toggle", () => paint());
  followNodePanel(() => { update(); if (card.open) paint(); });
  update();
}
