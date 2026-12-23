import { getNodeText } from "../attr/colors";
import { headFigure, paperFor, titleRows, titleSize } from "../attr/paper";
import { figureOf } from "../../../../ts/simulation/view/marks";
import { LEAD, lookOf, type Look, type Paper } from "../../../../ts/simulation/view/slip";
import { createTextDragBehavior } from "../handling/text";
import { set } from "./circle";
import { tabInside } from "./paper";
import type { NodeGroupSelection } from "./selection";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

// What a node says and where. On a slip the words are written on the paper, a
// row at a time about its middle; on a tab the sigil stands beside its figure;
// under a disc the title hangs one gap below, sized by the node's role and not
// its radius, so a grown node does not shout and a small one is still read
// (attr/paper.ts). A long title ends in an ellipsis unless its node is selected
// or titles are being named (tap-mode.ts); its whole text is its tooltip.
const SVG = 'http://www.w3.org/2000/svg';
const GAP = 4;

/** Whether a node says all of its title: it is selected, or titles are being named. */
export const showsWhole = (node: FactshiftSimulationNode): boolean =>
  Boolean(node.selected) || document.body?.dataset.tapMode === 'names';

const reachBelow = (node: FactshiftSimulationNode) => (node.r ?? 0) + GAP;

/** How far below a node's center its drawing ends, so a line leaving it downward can start past it (edges.ts). */
export function titleBottom(node: FactshiftSimulationNode): number {
  if (lookOf(node) !== 'disc') return paperFor(node, showsWhole(node)).h / 2;
  const lines = titleRows(node, showsWhole(node)).length;
  return (node.text?.fy ?? 0) + reachBelow(node) + (lines ? titleSize(node) * (1 + LEAD * (lines - 1)) + GAP : 0);
}

export function makeText(label: NodeGroupSelection) {
  const text = label.append('a').attr('target', '_blank').append('text').call(createTextDragBehavior());
  text.append('title');
}

export function drawText(label: SVGGElement, node: FactshiftSimulationNode, look: Look, paper: Paper): void {
  const link = label.firstElementChild as SVGAElement;
  const text = link.firstElementChild as SVGTextElement;
  const size = look === 'tab' ? Math.round(paper.h * 0.46) : titleSize(node);
  const rows = titleRows(node, showsWhole(node));
  set(link, 'href', node.url);
  (text.firstElementChild as SVGTitleElement).textContent = getNodeText(node) ?? '';
  text.setAttribute('font-size', String(size));
  const printed = look === 'slip' ? headFigure(node, rows, size) : null;
  const x = look === 'tab' ? tabInside(paper, node.rides?.edge).sigil : look === 'slip' ? (printed ? printed.size * 0.62 : 0) : node.text?.fx ?? 0;
  // The first row's baseline: a slip's rows stand about its middle, a disc's title one gap below it.
  const y = look === 'disc' ? (node.text?.fy ?? 0) + reachBelow(node) + size * 0.8 : size * 0.35 - ((rows.length - 1) * size * LEAD) / 2;
  const spans: SVGTSpanElement[] = [];
  rows.forEach((row, line) => row.forEach((run, at) => {
    const span = document.createElementNS(SVG, 'tspan');
    if (!at) {
      span.setAttribute('x', String(Math.round(x * 10) / 10));
      span.setAttribute('y', String(Math.round((y + line * size * LEAD) * 10) / 10));
    }
    if (run.tone) span.dataset.tone = run.tone;
    if (run.tone === 'mark' || look === 'tab') span.dataset.mark = figureOf(run.text)?.ink ?? '';
    if (node.text?.color) span.setAttribute('fill', node.text.color);
    span.textContent = run.text;
    spans.push(span);
  }));
  while (text.lastElementChild instanceof SVGTSpanElement) text.lastElementChild.remove();
  text.append(...spans);
}
