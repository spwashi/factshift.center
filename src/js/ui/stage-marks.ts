// The stage's marks, drawn: the one mark where loose nodes rest, a taped cross
// a hand can move, and the nine areas shown while something is carried. A
// release near one lands on it. A set-down leaves a ring that fades.
import { drag, select } from "d3";
import { homeOfNode, reheatForThrow, stageMarkNow, stageNow } from "../../ts/simulation/forces";
import { markNear, moveMark, onStageChanged, releaseMark, stageMarks } from "../../ts/simulation/stage-mark";
import type { FactshiftSimulationNode } from "../../ts/types/global";
import { ensureSpwashiInterface } from "../spwashi/interface";
import { sayNearHandle } from "./handle-said";

const SVG = "http://www.w3.org/2000/svg";
/** How near a release lands on a mark, in canvas units. */
export const MARK_REACH = 34;

const layer = (): Element | null => document.querySelector(".simulation-edges")?.parentElement ?? null;

function shape(parent: Element, name: string, attributes: Record<string, string> = {}): SVGElement {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  parent.append(element);
  return element;
}

let mark: SVGGElement | null = null;
let spikes: SVGGElement | null = null;

const isLoose = (node: FactshiftSimulationNode) => homeOfNode(node).reason === "stage";

function warmLoose(): void {
  const nodes = ensureSpwashiInterface().nodes ?? [];
  reheatForThrow(nodes.filter(isLoose));
}

function ensureMark(): SVGGElement | null {
  if (mark?.isConnected) return mark;
  const parent = layer();
  if (!parent) return null;
  mark = document.createElementNS(SVG, "g");
  mark.id = "stage-mark";
  mark.setAttribute("role", "img");
  shape(mark, "circle", { r: "22", class: "stage-mark-hit" });
  shape(mark, "path", { d: "M-9 0H9M0 -9V9", class: "stage-mark-tape" });
  shape(mark, "text", { y: "24", "text-anchor": "middle", class: "stage-mark-name" });
  parent.prepend(mark);
  select<SVGGElement, unknown>(mark).call(
    drag<SVGGElement, unknown>()
      .container(parent as SVGGElement)
      .on("start", () => { showSpikes(true); })
      .on("drag", (event) => {
        const stage = stageNow();
        const near = markNear(event.x, event.y, stage, MARK_REACH);
        moveMark(near?.x ?? event.x, near?.y ?? event.y, stage, near?.name ?? "the mark");
        lightSpike(near?.name ?? "");
      })
      .on("end", () => {
        showSpikes(false);
        warmLoose();
        sayNearHandle(`@mark[${stageMarkNow().name}]`);
      }),
  );
  mark.addEventListener("dblclick", (event) => {
    event.stopPropagation();
    releaseMark();
    warmLoose();
    sayNearHandle(`@mark[${stageMarkNow().name}]`);
  });
  return mark;
}

/** Draw the mark where loose nodes rest; it shows only while something rests there. */
export function renderStageMark(): void {
  const g = ensureMark();
  if (!g) return;
  const now = stageMarkNow();
  const any = (ensureSpwashiInterface().nodes ?? []).some(isLoose);
  g.style.display = any ? "" : "none";
  g.setAttribute("transform", `translate(${now.x} ${now.y})`);
  g.setAttribute("aria-label", `Loose nodes rest at ${now.name}`);
  // The wings are narrow: their name is said in two rows.
  g.querySelector("text")?.replaceChildren(...now.name.split(/(?<=,) /).map((row, index) => {
    const span = document.createElementNS(SVG, "tspan");
    span.setAttribute("x", "0");
    if (index) span.setAttribute("dy", "1.15em");
    span.textContent = row;
    return span;
  }));
}

function ensureSpikes(): SVGGElement | null {
  if (spikes?.isConnected) return spikes;
  const parent = layer();
  if (!parent) return null;
  spikes = document.createElementNS(SVG, "g");
  spikes.id = "stage-spikes";
  spikes.setAttribute("aria-hidden", "true");
  spikes.style.display = "none";
  parent.prepend(spikes);
  return spikes;
}

/** The nine areas, while something is carried. */
export function showSpikes(shown: boolean): void {
  const g = ensureSpikes();
  if (!g) return;
  g.style.display = shown ? "" : "none";
  if (!shown) return;
  g.replaceChildren();
  for (const each of stageMarks(stageNow())) {
    const spike = shape(g, "g", { transform: `translate(${each.x} ${each.y})`, "data-spike": each.name });
    shape(spike, "path", { d: "M-6 0H6M0 -6V6" });
    shape(spike, "text", { y: "18", "text-anchor": "middle" }).textContent = each.name;
  }
}

/** The area a release would land on. */
export function lightSpike(name: string): void {
  spikes?.querySelector("[data-lit]")?.removeAttribute("data-lit");
  if (name) spikes?.querySelector(`[data-spike="${CSS.escape(name)}"]`)?.setAttribute("data-lit", "");
}

/** How far a set-down reaches, and how long its ring takes to get there (selection.scss, .set-down). */
const RING_REACH = 80;
const RING_MS = 420;
let rings = 0;

/**
 * A node set down sends a ring out at one speed, and each
 * loose neighbour gives way as the ring reaches it: the near first, the far
 * later and less. How late a thing answers is how far away it is (spw-workbench
 * threshold-distance.spw, distance in motion). The line's parts and anything
 * placed stand still: a closed frame is neutral from outside.
 */
export function setDown(node: FactshiftSimulationNode): void {
  const parent = layer();
  if (!parent) return;
  const x = node.x ?? 0;
  const y = node.y ?? 0;
  const r = Math.min(node.r ?? 12, RING_REACH - 1);
  const ring = shape(parent, "circle", { cx: String(x), cy: String(y), r: String(RING_REACH), class: "set-down" });
  ring.style.setProperty("--from", String(r / RING_REACH));
  ring.addEventListener("animationend", () => ring.remove(), { once: true });
  const waiting: Array<{ other: FactshiftSimulationNode; ux: number; uy: number; at: number; give: number }> = [];
  for (const other of ensureSpwashiInterface().nodes ?? []) {
    if (other === node || other.fx != null || other.anchor) continue;
    const dx = (other.x ?? 0) - x;
    const dy = (other.y ?? 0) - y;
    const away = Math.hypot(dx, dy) || 1;
    if (away > RING_REACH) continue;
    const at = (Math.max(0, away - r) / (RING_REACH - r)) * RING_MS;
    waiting.push({ other, ux: dx / away, uy: dy / away, at, give: 3 * (1 - away / RING_REACH) });
  }
  const simulation = ensureSpwashiInterface().simulation;
  if (!waiting.length || !simulation) return;
  const started = performance.now();
  const name = `tick.ring-${(rings += 1)}`;
  simulation.on(name, () => {
    const now = performance.now() - started;
    for (let i = waiting.length - 1; i >= 0; i -= 1) {
      const { other, ux, uy, at, give } = waiting[i];
      if (at > now) continue;
      other.vx = (other.vx ?? 0) + ux * give;
      other.vy = (other.vy ?? 0) + uy * give;
      waiting.splice(i, 1);
    }
    if (!waiting.length) simulation.on(name, null);
  });
}

export function initStageMarks(): void {
  onStageChanged(renderStageMark);
  renderStageMark();
}
