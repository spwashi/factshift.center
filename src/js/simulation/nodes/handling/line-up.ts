// On a page of type (modes/spw/line-typeset.ts), a word in hand lines up with
// the words it is near: its first letter with their edge, its baseline with
// theirs (view/align.ts). The edge and the line it has taken are drawn while it
// is held, broken wherever they would strike a word. Shift holds it free.
import { alignTo, type Stance } from "../../../../ts/simulation/view/align";
import type { Box } from "../../../../ts/simulation/view/framing";
import { clearRuns } from "../../../../ts/simulation/view/gaps";
import { CLOSE, lookOf, sheetOf } from "../../../../ts/simulation/view/slip";
import { layoutMode } from "../../../modes/spw/reading";
import { stageScale } from "../../camera";
import { paperOn, titleSize } from "../attr/paper";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

/** How near is near, on the screen. */
const REACH = 9;
const SVG = "http://www.w3.org/2000/svg";

function stanceOf(node: FactshiftSimulationNode): Stance {
  const paper = paperOn(node);
  const sheet = sheetOf(paper);
  const size = titleSize(node);
  const x = node.x ?? 0;
  const left = x + sheet.x;
  return { id: String(node.id), edge: left + (size * CLOSE) / 2, base: (node.y ?? 0) + (paper.row ?? 0) + size * 0.35, left, right: left + sheet.w };
}

const isType = (node: FactshiftSimulationNode): boolean => Boolean(node.set) && !node.rides && lookOf(node) === "slip";

/** Draw what a page of type says about the word in hand: the edge and the baseline it shares, or the blank it would fill (type-draft.ts). */
export function showLines(paths: string[]): void {
  const nodes = document.querySelector<SVGGElement>("#simulation .simulation-nodes");
  let layer = document.querySelector<SVGPathElement>("#simulation path.line-up");
  if (!paths.length || !nodes) {
    layer?.remove();
    return;
  }
  if (!layer) {
    layer = document.createElementNS(SVG, "path");
    layer.classList.add("line-up");
    layer.setAttribute("aria-hidden", "true");
    nodes.before(layer);
  }
  layer.setAttribute("d", paths.join(""));
}

/** Bring a word in hand to the edge and the baseline it is near, and show them. */
export function lineUp(node: FactshiftSimulationNode, all: readonly FactshiftSimulationNode[], isHeld: (node: FactshiftSimulationNode) => boolean): void {
  if (layoutMode() !== "typeset" || !isType(node)) return;
  const x = node.fx ?? node.x ?? 0;
  const y = node.fy ?? node.y ?? 0;
  const around = all.filter(each => each !== node && !isHeld(each));
  const others = around.filter(isType);
  // Its words and the marks they wear: an edge passes beside them, never over one.
  const boxes: Box[] = around.filter(each => each.set && lookOf(each) !== "disc").map(each => {
    const { w, h } = paperOn(each);
    return { x: (each.x ?? 0) - w / 2, y: (each.y ?? 0) - h / 2, width: w, height: h };
  });
  const moving = stanceOf({ ...node, x, y });
  // Its own copy has no paper kept for it, so it is measured from the node in hand.
  const mine = stanceOf(node);
  Object.assign(moving, { edge: mine.edge + x - (node.x ?? 0), base: mine.base + y - (node.y ?? 0), left: mine.left + x - (node.x ?? 0), right: mine.right + x - (node.x ?? 0) });
  const { dx, dy, edge, line } = alignTo(moving, others.map(stanceOf), REACH / stageScale());
  node.fx = x + dx;
  node.fy = y + dy;
  const f = (value: number) => Math.round(value * 10) / 10;
  const paths: string[] = [];
  // The edge runs just outside the letters, and the line just under their feet.
  if (edge && edge.to > edge.from) {
    const at = edge.x - 8;
    for (const [a, b] of clearRuns({ x: at, y: edge.from - 24 }, { x: at, y: edge.to + 14 }, boxes, 1)) paths.push(`M${f(a.x)} ${f(a.y)}L${f(b.x)} ${f(b.y)}`);
  }
  if (line) paths.push(`M${f(line.from)} ${f(line.y + 7)}H${f(line.to)}`);
  showLines(paths);
}

export const clearLineUp = (): void => showLines([]);
