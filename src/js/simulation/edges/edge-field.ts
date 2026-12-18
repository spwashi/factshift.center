import { contours, geoPath } from "d3";
import { samplePull, type FieldTie } from "./contours";
import type { FactshiftSimulationLink as Link } from "../../../ts/types/global";
import { getSpwashiState } from "../../../ts/spwashi/state";
import { isForceEnabled } from "../active-forces";
import { getSelectedNodes, onSelectionChange } from "../selection";
import { linkPull } from "./relations";

const notes = {
  off: "Inward arrows pull. Outward arrows push.",
  inspect: "Touch or hover a tie, or focus a node to see its ties.",
  selection: "Select nodes to see the pull or push on their ties.",
  all: "All ties. Arrows show spring pull or push before other forces.",
};
type Scope = keyof typeof notes;
let scope: Scope = "off";
let links: Link[] = [];
let path: SVGPathElement | undefined;
let contour = false;
let bands: SVGGElement | undefined;
let lastDraw = -Infinity;
let pending: ReturnType<typeof setTimeout> | undefined;

function paintBands(ties: FieldTie[]): void {
  const result = samplePull(ties);
  if (!result) {
    bands?.replaceChildren();
    return;
  }
  const levels = contours().size([result.w, result.h]).thresholds([.05, .25, .75, 1.6, 3]);
  const project = geoPath();
  if (!bands?.isConnected) {
    const group = path?.parentElement;
    if (!group) return;
    bands = document.createElementNS("http://www.w3.org/2000/svg", "g");
    bands.setAttribute("aria-hidden", "true");
    bands.classList.add("pull-contours");
    group.prepend(bands);
  }
  bands.setAttribute("transform", result.transform);
  for (const sign of ["pull", "push"] as const) {
    let stroke = bands.querySelector<SVGPathElement>("." + sign);
    if (!stroke) {
      stroke = bands.appendChild(document.createElementNS("http://www.w3.org/2000/svg", "path"));
      stroke.classList.add(sign);
    }
    const values = sign === "pull" ? result.grid : result.grid.map(v => -v);
    stroke.setAttribute("d", levels(values).map(level => project(level)).join(""));
  }
}

let pointer: Element | null = null;
let focus: Element | null = null;

// One path in scene coordinates. The two arrows stay between the rims,
// leaving the centre clear so inward and outward never cross over.
function paint(): void {
  clearTimeout(pending);
  pending = undefined;
  if (!contour && bands?.childElementCount) bands.replaceChildren();
  const target = scope === "inspect" ? pointer ?? focus : null;
  if (scope === "off" || (scope === "inspect" && !target) || !isForceEnabled("link")) {
    bands?.replaceChildren();
    path?.removeAttribute("d");
    return;
  }
  if (!path?.isConnected) {
    const group = document.querySelector("#simulation .simulation-edges");
    if (!group) return;
    path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("aria-hidden", "true");
    path.classList.add("edge-field");
    group.append(path);
  }
  const selected = scope === "selection" ? new Set(getSelectedNodes().map(node => node.id)) : null;
  const scale = getSpwashiState().parameters.forces.linkScale ?? 1;
  const id = target?.getAttribute("data-node-id");
  const tie = (target as { __data__?: Link } | null)?.__data__;
  const ties: FieldTie[] = [];
  let d = "";
  for (const link of links) {
    const { source: a, target: b } = link;
    if (!a || !b || typeof a !== "object" || typeof b !== "object") continue;
    if (selected && !selected.has(a.id) && !selected.has(b.id)) continue;
    if (target && link !== tie && (id == null || (String(a.id) !== id && String(b.id) !== id))) continue;
    if (a.x == null || a.y == null || b.x == null || b.y == null) continue;
    const dx = b.x - a.x, dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    const start = a.r ?? 20, end = length - (b.r ?? 20);
    const gap = end - start;
    if (!Number.isFinite(length) || !length) continue;
    const pull = linkPull(link, length, scale);
    if (!Number.isFinite(pull) || Math.abs(pull) < 0.01) continue;
    if (contour) ties.push({ x: a.x, y: a.y, dx, dy, pull });
    if (gap < 16) continue;
    const ux = dx / length, uy = dy / length;
    const size = Math.min(gap * 0.36, 7 + 5 * Math.log1p(Math.abs(pull)), 30);
    for (const side of [1, -1]) {
      const sign = side * Math.sign(pull);
      const tip = start + gap * (0.5 - side * 0.25) + sign * size / 2;
      const x = a.x + ux * tip, y = a.y + uy * tip;
      const head = Math.min(5, size * 0.55) * sign;
      const hx = x - ux * head, hy = y - uy * head;
      d += `M${x - ux * size * sign},${y - uy * size * sign}L${x},${y}M${hx - uy * head * .7},${hy + ux * head * .7}L${x},${y}L${hx + uy * head * .7},${hy - ux * head * .7}`;
    }
  }
  path.setAttribute("d", d);
  if (contour) {
    lastDraw = performance.now();
    paintBands(ties);
  }
}

export function drawEdgeField(scene: Link[]): void {
  links = scene;
  if (scope === "off") return;
  const wait = lastDraw + 80 - performance.now();
  if (contour && wait > 0) {
    if (pending === undefined) pending = setTimeout(paint, wait);
  } else paint();
}

export function initEdgeField(): void {
  const controls = document.querySelectorAll<HTMLButtonElement>("#edge-field-controls button");
  const note = document.querySelector("#edge-field-note");
  const toggle = document.querySelector<HTMLButtonElement>("#edge-contours");
  for (const button of controls) button.addEventListener("click", () => {
    scope = button.value as Scope;
    if (scope === "off") {
      contour = false;
      toggle?.setAttribute("aria-pressed", "false");
    }
    for (const choice of controls) choice.setAttribute("aria-pressed", String(choice === button));
    if (note) note.textContent = notes[scope];
    paint();
  });
  toggle?.addEventListener("click", () => {
    contour = !contour;
    toggle.setAttribute("aria-pressed", String(contour));
    if (contour && scope === "off") {
      document.querySelector<HTMLButtonElement>('#edge-field-controls button[value="all"]')?.click();
    } else paint();
  });
  onSelectionChange(() => { if (scope === "selection") paint(); });
  const hit = (el: EventTarget | null) => el instanceof Element ? el.closest("#simulation .node-group, #simulation .link-hit") : null;
  const inspect = (el: EventTarget | null, keyboard = false) => {
    const next = hit(el);
    if (next === (keyboard ? focus : pointer)) return;
    if (keyboard) focus = next;
    else pointer = next;
    if (scope === "inspect") paint();
  };
  const svg = document.querySelector<SVGSVGElement>("#simulation");
  svg?.addEventListener("pointerover", e => inspect(e.target));
  svg?.addEventListener("pointerout", e => inspect(e.relatedTarget));
  svg?.addEventListener("pointercancel", () => inspect(null));
  svg?.addEventListener("focusin", e => inspect(e.target, true));
  svg?.addEventListener("focusout", e => inspect(e.relatedTarget, true));
}
