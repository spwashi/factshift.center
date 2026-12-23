// Nodes arranged into a figure where they stand. The figures are the ones the
// canvas already draws for a body's joins (line-anatomy.ts): a row for an
// order and a ring for things in common, with a column (a row stood up) and
// together, a knot packed close. Each node goes in the order the held line
// names it, then the order it was chosen, and is pinned there (placed, fx,
// fy) so the figure holds until it is let go.
//
// A figure keeps to the stage, and as far out from under the open tool's
// window as the stage allows, so a phone sees the figure form. Every move glides
// a moment (at once with reduced motion), and what it moved can be put back.
import { paperFor } from "./nodes/attr/paper";
import { lookOf } from "../../ts/simulation/view/slip";
import { easeCubicInOut, packEnclose, packSiblings } from "d3";
import type { FactshiftSimulationNode } from "../../ts/types/global";
import { getHeldLine } from "../modes/spw/held-line";
import { getSpwashiState } from "../spwashi/state";
import { getSpwashiSimulationState } from "../spwashi/simulation-state";
import { openToolWindow } from "../ui/tool-window";
import { getAllNodes } from "./nodes/data/selectors/multiple";
import { svgPoint } from "./selection";

export type Figure = "together" | "row" | "column" | "ring";

type Point = { x: number; y: number };
type Foot = { w: number; h: number; r: number };
type Box = { x0: number; y0: number; x1: number; y1: number };

const GAP = 14;
const MARGIN = 20; // the bounding force's margin (forces.ts)
const GLIDE_MS = 320;

const wordy = (character: string | undefined) => Boolean(character && /[\w-]/.test(character));

/** Where the line names a word whole ("a" is not found inside "garden"); -1 where it does not. */
function namedAt(line: string, name: string): number {
  for (let at = line.indexOf(name); at >= 0; at = line.indexOf(name, at + 1)) {
    if (!wordy(line[at - 1]) && !wordy(line[at + name.length])) return at;
  }
  return -1;
}

/** The nodes in the order the held line names them; any it does not name follow, in the order given. */
export function inLineOrder(nodes: FactshiftSimulationNode[]): FactshiftSimulationNode[] {
  const line = getHeldLine();
  const at = (node: FactshiftSimulationNode) => {
    const name = String(node.name ?? "");
    const index = name && line ? namedAt(line, name) : -1;
    return index < 0 ? Infinity : index;
  };
  return nodes
    .map((node, given) => ({ node, given, at: at(node) }))
    .sort((a, b) => (a.at === b.at ? a.given - b.given : a.at - b.at))
    .map(each => each.node);
}

/** The room a node takes: its circle, and its name hung below it. */
function footOf(node: FactshiftSimulationNode): Foot {
  const r = node.r ?? 10;
  if (lookOf(node) !== "disc") return { ...paperFor(node), r };
  let label = { width: 0, height: 0 };
  const id = String(node.id ?? "");
  try {
    const text = id ? document.querySelector<SVGGraphicsElement>(`g[data-node-id="${CSS.escape(id)}"] .node-label`) : null;
    if (text) label = text.getBBox();
  } catch {
    // Not drawn yet: its name's length stands in.
  }
  if (!label.width && node.name) label = { width: String(node.name).length * 7.5, height: 16 };
  return { w: Math.max(2 * r, label.width), h: 2 * r + (label.height ? label.height + 4 : 0), r };
}

/** Lines of feet laid along one axis, wrapped to the room, the lines stacked across it; centered on 0. */
function strip(feet: Foot[], along: "x" | "y", room: number): Point[] {
  const size = (foot: Foot) => (along === "x" ? foot.w : foot.h);
  const thick = (foot: Foot) => (along === "x" ? foot.h : foot.w);
  const lines: number[][] = [];
  let used = 0;
  feet.forEach((foot, index) => {
    const line = lines[lines.length - 1];
    if (line && used + GAP + size(foot) <= room) {
      line.push(index);
      used += GAP + size(foot);
    } else {
      lines.push([index]);
      used = size(foot);
    }
  });
  const widths = lines.map(line => Math.max(...line.map(index => thick(feet[index]))));
  let across = -(widths.reduce((sum, width) => sum + width, 0) + GAP * (lines.length - 1)) / 2;
  const places: Point[] = new Array(feet.length);
  lines.forEach((line, lineIndex) => {
    let at = -(line.reduce((sum, index) => sum + size(feet[index]), 0) + GAP * (line.length - 1)) / 2;
    const middle = across + widths[lineIndex] / 2;
    for (const index of line) {
      const foot = feet[index];
      const center = at + size(foot) / 2;
      // A row lines up its circles; a column stacks each circle above its name.
      places[index] = along === "x" ? { x: center, y: middle } : { x: middle, y: center - foot.h / 2 + foot.r };
      at += size(foot) + GAP;
    }
    across += widths[lineIndex] + GAP;
  });
  return places;
}

/** Evenly round, from the top, clockwise: wide enough that each node and the next keep their rooms apart. */
function ring(feet: Foot[]): Point[] {
  if (feet.length === 1) return [{ x: 0, y: 0 }];
  const room = (foot: Foot) => Math.max(foot.w, foot.h) / 2;
  const chord = 2 * Math.sin(Math.PI / feet.length);
  const radius = Math.max(36, ...feet.map((foot, index) => (room(foot) + room(feet[(index + 1) % feet.length]) + GAP) / chord));
  return feet.map((_, index) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * index) / feet.length;
    return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
  });
}

/** Drawn in close: each node's room a disk, packed against the others (d3's packSiblings), the knot centered. */
function together(feet: Foot[]): Point[] {
  const disks = packSiblings(feet.map(foot => ({ r: Math.max(foot.w, foot.h) / 2 + GAP / 4 })));
  const hull = packEnclose(disks);
  // A disk's middle is its room's middle; the circle sits above its name.
  return disks.map((disk, index) => ({ x: disk.x - hull.x, y: disk.y - hull.y - feet[index].h / 2 + feet[index].r }));
}

function stage(): { width: number; height: number } {
  const parameters = getSpwashiState().parameters ?? {};
  return { width: parameters.width ?? window.innerWidth, height: parameters.height ?? window.innerHeight };
}

/** The open tool's window, in the stage's own units (the camera may be zoomed). */
function windowBox(): Box | null {
  const panel = openToolWindow();
  const svg = document.querySelector<SVGSVGElement>("svg#simulation");
  if (!panel || !svg) return null;
  const rect = panel.getBoundingClientRect();
  const a = svgPoint(svg, rect.left, rect.top);
  const b = svgPoint(svg, rect.right, rect.bottom);
  return { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
}

/** Where the figure's middle goes: at the nodes' middle, kept to the stage, and as clear of the open window as the stage allows. */
function middleFor(places: Point[], feet: Foot[], from: Point): Point {
  const box: Box = {
    x0: Math.min(...places.map((place, i) => place.x - feet[i].w / 2)),
    x1: Math.max(...places.map((place, i) => place.x + feet[i].w / 2)),
    y0: Math.min(...places.map((place, i) => place.y - feet[i].r)),
    y1: Math.max(...places.map((place, i) => place.y - feet[i].r + feet[i].h)),
  };
  const { width, height } = stage();
  const keep = (value: number, low: number, high: number) => (low > high ? (low + high) / 2 : Math.max(low, Math.min(high, value)));
  const inStage = (at: Point): Point => ({
    x: keep(at.x, MARGIN - box.x0, width - MARGIN - box.x1),
    y: keep(at.y, MARGIN - box.y0, height - MARGIN - box.y1),
  });
  const at = inStage(from);
  const covered = windowBox();
  if (!covered) return at;
  // How much of the figure the window would cover, there.
  const hidden = (point: Point) => {
    const w = Math.min(point.x + box.x1, covered.x1) - Math.max(point.x + box.x0, covered.x0);
    const h = Math.min(point.y + box.y1, covered.y1) - Math.max(point.y + box.y0, covered.y0);
    return w > 0 && h > 0 ? w * h : 0;
  };
  if (!hidden(at)) return at;
  const distance = (point: Point) => Math.hypot(point.x - at.x, point.y - at.y);
  return [
    at,
    { x: at.x, y: covered.y0 - GAP - box.y1 },
    { x: at.x, y: covered.y1 + GAP - box.y0 },
    { x: covered.x0 - GAP - box.x1, y: at.y },
    { x: covered.x1 + GAP - box.x0, y: at.y },
  ].map(inStage).sort((a, b) => hidden(a) - hidden(b) || distance(a) - distance(b))[0];
}

const placedYet = (node: FactshiftSimulationNode) => Number.isFinite(node.x) && Number.isFinite(node.y);

/** Where each node goes in the figure, in the order given. */
export function figurePlaces(nodes: FactshiftSimulationNode[], figure: Figure): Point[] {
  const feet = nodes.map(footOf);
  const { width, height } = stage();
  const places = figure === "row" ? strip(feet, "x", width - 2 * MARGIN)
    : figure === "column" ? strip(feet, "y", height - 2 * MARGIN)
    : figure === "ring" ? ring(feet)
    : together(feet);
  // Their middle; a node made a moment ago has no place yet, and the stage's middle stands in for all unplaced.
  const known = nodes.filter(placedYet);
  const from = known.length
    ? { x: known.reduce((sum, node) => sum + (node.x ?? 0), 0) / known.length, y: known.reduce((sum, node) => sum + (node.y ?? 0), 0) / known.length }
    : { x: width / 2, y: height / 2 };
  const middle = middleFor(places, feet, from);
  return places.map(place => ({ x: middle.x + place.x, y: middle.y + place.y }));
}

const render = () => getSpwashiSimulationState().internalTicker?.();

let gliding = 0;

/** Move each node to its place over a moment, pinned all the way; then the after. */
export function glide(moves: Array<{ node: FactshiftSimulationNode } & Point>, after?: () => void): void {
  const token = ++gliding;
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  // A node with no place yet starts where it is going.
  const from = moves.map(({ node, x, y }) => (placedYet(node) ? { x: node.x ?? x, y: node.y ?? y } : { x, y }));
  const start = performance.now();
  const frame = (now: number) => {
    if (token !== gliding) return;
    const t = still ? 1 : Math.min(1, (now - start) / GLIDE_MS);
    const eased = easeCubicInOut(t);
    moves.forEach(({ node, x, y }, index) => {
      node.x = node.fx = from[index].x + (x - from[index].x) * eased;
      node.y = node.fy = from[index].y + (y - from[index].y) * eased;
      node.vx = 0;
      node.vy = 0;
    });
    render();
    if (t < 1) requestAnimationFrame(frame);
    else after?.();
  };
  requestAnimationFrame(frame);
}

/** Lay the nodes out as a figure, pinned. */
export function arrange(nodes: FactshiftSimulationNode[], figure: Figure, after?: () => void): void {
  const places = figurePlaces(nodes, figure);
  for (const node of nodes) node.placed = true;
  glide(nodes.map((node, index) => ({ node, ...places[index] })), after);
}

type Kept = Pick<FactshiftSimulationNode, "x" | "y" | "fx" | "fy" | "placed"> & { node: FactshiftSimulationNode };

/** Where the nodes stand and whether they are pinned, to put back. */
export function keepPlaces(nodes: FactshiftSimulationNode[]): Kept[] {
  return nodes.map(node => ({ node, x: node.x, y: node.y, fx: node.fx, fy: node.fy, placed: node.placed }));
}

/** Glide the nodes back to where they stood, pinned as they were. */
export function putBack(kept: Kept[], after?: () => void): void {
  // By id: a redraw of the held line (a layout's step) makes new nodes for the same parts.
  const onCanvas = new Map(getAllNodes().map(node => [node.id, node]));
  const live = kept.flatMap(each => {
    const node = onCanvas.get(each.node.id);
    return node ? [{ ...each, node }] : [];
  });
  glide(live.map(each => ({ node: each.node, x: each.x ?? 0, y: each.y ?? 0 })), () => {
    for (const each of live) {
      each.node.fx = each.fx;
      each.node.fy = each.fy;
      each.node.placed = each.placed;
    }
    render();
    after?.();
  });
}
