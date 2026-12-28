// Soft optical hull membranes around `#>` frames and resonance clusters in the
// interpretive Document Field (`file-map.ts`). Computed live from node
// positions using `d3.polygonHull` on each simulation tick, so dragging a hub
// lets its constellation and enclosing membrane breathe together.
import { polygonHull } from "d3";
import { getSpwashiState } from "../../ts/spwashi/state";
import type { FieldHullGroup } from "../../ts/simulation/document-field";
import type { Box } from "../../ts/simulation/view/framing";

const SVG_NS = "http://www.w3.org/2000/svg";
const COMPASS = 8;

export interface HullPoint {
  x: number;
  y: number;
  r: number;
}

/** Smooth closed quadratic midpoint spline through a convex hull polygon. */
export function smoothClosedPath(vertices: ReadonlyArray<[number, number]>): string {
  const n = vertices.length;
  if (n < 3) return "";
  const mid = (a: [number, number], b: [number, number]): [number, number] => [
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2,
  ];
  const start = mid(vertices[n - 1], vertices[0]);
  let d = `M${start[0].toFixed(1)},${start[1].toFixed(1)}`;
  for (let i = 0; i < n; i += 1) {
    const curr = vertices[i];
    const next = vertices[(i + 1) % n];
    const m = mid(curr, next);
    d += `Q${curr[0].toFixed(1)},${curr[1].toFixed(1)} ${m[0].toFixed(1)},${m[1].toFixed(1)}`;
  }
  return `${d}Z`;
}

/** Compute a padded, rounded optical membrane path and top anchor for a set of nodes. */
export function buildHullGeometry(
  points: ReadonlyArray<HullPoint>,
  pad = 26,
): { d: string; labelX: number; labelY: number; box: Box } | null {
  if (!points.length) return null;
  const expanded: Array<[number, number]> = [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const p of points) {
    const reach = Math.max(12, p.r) + pad;
    if (p.x - reach < minX) minX = p.x - reach;
    if (p.y - reach < minY) minY = p.y - reach;
    if (p.x + reach > maxX) maxX = p.x + reach;
    if (p.y + reach > maxY) maxY = p.y + reach;
    for (let k = 0; k < COMPASS; k += 1) {
      const a = (k / COMPASS) * Math.PI * 2;
      expanded.push([p.x + Math.cos(a) * reach, p.y + Math.sin(a) * reach]);
    }
  }

  const hull = polygonHull(expanded);
  if (!hull || hull.length < 3) return null;
  const top = hull.reduce((best, curr) => (curr[1] < best[1] ? curr : best), hull[0]);
  return {
    d: smoothClosedPath(hull),
    labelX: top[0],
    labelY: top[1] - 8,
    box: { x: minX, y: minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) },
  };
}

let activeGroups: FieldHullGroup[] = [];
let onSelectHull: ((group: FieldHullGroup, box: Box) => void) | null = null;
const lastBoxes = new Map<string, Box>();

/** Set active hull groups for the live Document Field. */
export function setFieldHulls(
  groups: FieldHullGroup[],
  onSelect?: (group: FieldHullGroup, box: Box) => void,
): void {
  activeGroups = groups;
  onSelectHull = onSelect ?? null;
  lastBoxes.clear();
  if (!groups.length) clearFieldHulls();
}

/** Remove the field-hull SVG overlay when leaving the Document Field. */
export function clearFieldHulls(): void {
  activeGroups = [];
  onSelectHull = null;
  lastBoxes.clear();
  if (typeof document !== "undefined") {
    document.querySelector("#simulation .simulation-content > g.field-hulls")?.remove();
  }
}

/** Recompute and paint soft optical membranes around active field groups on each tick. */
export function updateFieldHulls(): void {
  if (typeof document === "undefined") return;
  const content = document.querySelector<SVGGElement>("#simulation .simulation-content");
  if (!content) return;
  if (!activeGroups.length) {
    content.querySelector(":scope > g.field-hulls")?.remove();
    return;
  }

  let layer = content.querySelector<SVGGElement>(":scope > g.field-hulls");
  if (!layer) {
    layer = document.createElementNS(SVG_NS, "g");
    layer.classList.add("field-hulls");
    // Place hulls behind edges and nodes so optical discs and ties read cleanly on top.
    const anchor = content.querySelector(":scope > g.edges-layer, :scope > g.nodes-layer");
    if (anchor) content.insertBefore(layer, anchor);
    else content.prepend(layer);
  }

  const nodes = getSpwashiState().nodes ?? [];
  const byId = new Map(nodes.map(n => [String(n.id), n]));
  const keptIds = new Set<string>();

  for (const group of activeGroups) {
    const pts: HullPoint[] = [];
    for (const id of group.nodeIds) {
      const n = byId.get(id);
      if (n && Number.isFinite(n.x) && Number.isFinite(n.y)) {
        pts.push({ x: n.x!, y: n.y!, r: n.r ?? 20 });
      }
    }
    const geom = buildHullGeometry(pts, 28);
    if (!geom) continue;
    keptIds.add(group.id);
    lastBoxes.set(group.id, geom.box);

    let g = layer.querySelector<SVGGElement>(`g.field-hull-group[data-hull-id="${CSS.escape(group.id)}"]`);
    if (!g) {
      g = document.createElementNS(SVG_NS, "g");
      g.classList.add("field-hull-group");
      g.dataset.hullId = group.id;
      g.dataset.colorindex = String(group.colorindex);
      const path = document.createElementNS(SVG_NS, "path");
      path.classList.add("field-hull");
      const text = document.createElementNS(SVG_NS, "text");
      text.classList.add("field-hull-label");
      text.setAttribute("text-anchor", "middle");
      g.append(path, text);
      g.addEventListener("click", (event) => {
        event.stopPropagation();
        const box = lastBoxes.get(group.id);
        if (box && onSelectHull) onSelectHull(group, box);
      });
      layer.append(g);
    }
    const path = g.children[0] as SVGPathElement;
    const text = g.children[1] as SVGTextElement;
    if (path.getAttribute("d") !== geom.d) path.setAttribute("d", geom.d);
    text.setAttribute("x", geom.labelX.toFixed(1));
    text.setAttribute("y", geom.labelY.toFixed(1));
    if (text.textContent !== group.label) text.textContent = group.label;
  }

  // Prune stale hull groups when switching lenses.
  for (const child of [...layer.children]) {
    const id = (child as SVGGElement).dataset.hullId ?? "";
    if (!keptIds.has(id)) child.remove();
  }
}
