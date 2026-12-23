// The paper a line is written on: a word's slip, and the tabs its marks are.
// Where a node is, its group's transform says (render/join.ts), so everything
// here is drawn once around 0,0 and again only when what it says changes.
import { set, nodeColorKey } from "./circle";
import { figureOf } from "../../../../ts/simulation/view/marks";
import { wordsOf } from "../../../../ts/simulation/view/picture";
import { markLook, sheetOf, type Look, type Paper } from "../../../../ts/simulation/view/slip";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

const SVG = 'http://www.w3.org/2000/svg';
const r1 = (value: number): string => String(Math.round(value * 10) / 10);

export function layPaper(rect: SVGRectElement, paper: Paper, node?: FactshiftSimulationNode): void {
  const { x, w } = sheetOf(paper);
  rect.setAttribute('x', r1(x));
  rect.setAttribute('y', r1(-paper.h / 2));
  rect.setAttribute('width', r1(w));
  rect.setAttribute('height', String(paper.h));
  if (!node) return;
  set(rect, 'data-colorindex', nodeColorKey(node));
  set(rect, 'data-selected', node.selected ? '' : null);
  if (node.color) rect.style.setProperty('--own-color', node.color);
  else rect.style.removeProperty('--own-color');
}

/** A mark's engraved figure (view/marks.ts), `size` across with its middle at x,y. Null puts it away. */
export function engrave(host: Element, sigil: string | null, size = 0, x = 0, y = 0): void {
  const figure = figureOf(sigil);
  for (const part of ['line', 'solid'] as const) {
    let path = host.querySelector<SVGPathElement>(`:scope > path.figure-${part}`);
    const d = figure?.[part];
    if (!d) {
      path?.remove();
      continue;
    }
    if (!path) {
      path = document.createElementNS(SVG, 'path');
      path.classList.add(`figure-${part}`);
      host.append(path);
    }
    path.setAttribute('d', d);
    path.setAttribute('transform', `translate(${r1(x - size / 2)} ${r1(y - size / 2)}) scale(${Math.round(size * 10) / 1000})`);
    // A stroke of 1.6 on the page, whatever size the figure is cut to.
    if (part === 'line') path.setAttribute('stroke-width', r1(160 / Math.max(1, size)));
  }
}

// A mark set as type is narrow, so a hand is given this much of the table before it.
const LEAST_HOLD = 24;
/** What a hand meets of a tab: all of it, and past its outer edge until there is enough to hold. */
export function holdOf(tab: Paper, edge: 'before' | 'after' = 'before'): Paper {
  const more = Math.min(0, tab.w - LEAST_HOLD);
  return markLook() === 'figures' || !more ? tab : { ...tab, hang: { before: edge === 'before' ? more : 0, after: edge === 'after' ? more : 0 } };
}

/** Where a tab's figure and its sigil stand: the sigil on the word's side, so ~ reads against door and ? after it. */
export const tabInside = (paper: Paper, edge: 'before' | 'after' = 'before'): { figure: number; sigil: number; size: number } => {
  const s = edge === 'before' ? 1 : -1;
  return { figure: -s * paper.w * 0.17, sigil: s * paper.w * 0.29, size: paper.h * 0.6 };
};

/** The figure a node wears: a tab's own, or the one printed at the head of a slip whose name starts with a mark. */
export function drawFigure(shape: SVGGElement, node: FactshiftSimulationNode, look: Look, paper: Paper, printed: { sigil: string; size: number } | null): void {
  if (markLook() !== 'figures') engrave(shape, null);
  else if (look === 'tab') {
    const inside = tabInside(paper, node.rides?.edge);
    engrave(shape, String(node.name), inside.size, inside.figure, 0);
  } else if (look === 'slip' && printed) {
    const { x, y, paper: slip } = wordsOf(paper);
    engrave(shape, printed.sigil, printed.size, x - slip.w / 2 + printed.size * 0.95, y);
  }
  else engrave(shape, null);
}

/** The shape a hand meets: a slip or a tab, or a disc. */
export const shapeOf = (group: Element): SVGGraphicsElement | null =>
  group.querySelector<SVGGraphicsElement>(group.getAttribute('data-look') === 'disc' ? ':scope > g.node-shape > circle' : ':scope > g.node-shape > rect.paper');

/** How far a point on the screen is past a node's edge (less than 0 inside it), or null when it is not drawn. */
export function gapTo(group: Element, point: { x: number; y: number }): number | null {
  const shape = shapeOf(group);
  const box = shape?.getBoundingClientRect();
  if (!box?.width) return null;
  const dx = Math.abs(point.x - (box.left + box.width / 2));
  const dy = Math.abs(point.y - (box.top + box.height / 2));
  if (shape instanceof SVGCircleElement) return Math.hypot(dx, dy) - box.width / 2;
  const past = { x: dx - box.width / 2, y: dy - box.height / 2 };
  return past.x < 0 && past.y < 0 ? Math.max(past.x, past.y) : Math.hypot(Math.max(0, past.x), Math.max(0, past.y));
}
