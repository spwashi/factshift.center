import { getNodeText } from "../attr/colors";
import { headFigure, paperFor, titleRows, titleSize } from "../attr/paper";
import { figureOf } from "../../../../ts/simulation/view/marks";
import { wordsOf } from "../../../../ts/simulation/view/picture";
import { CLOSE, LEAD, lookOf, markLook, setMark, sheetOf, type Look, type Paper, type Run } from "../../../../ts/simulation/view/slip";
import { createTextDragBehavior } from "../handling/text";
import { set } from "./circle";
import { tabInside } from "./paper";
import type { NodeGroupSelection } from "./selection";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

// What a node says and where. On a slip the words are written on the paper, a
// row at a time about its middle, and the marks at either end of a name hang off
// it, on the same line. A mark's tab says the mark alone, at its word's size, so
// both stand on one line too; beside its figure it is smaller. Under a disc the title hangs one gap below, sized by the node's role and not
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

/** What a mark's tab says: the mark, or its plain name. */
function sayTab(node: FactshiftSimulationNode): Run {
  const mark = String(node.name ?? '');
  const { text, em } = setMark(mark);
  return { text, tone: 'mark', mark, ...(em === 1 ? {} : { em }) };
}

export function drawText(label: SVGGElement, node: FactshiftSimulationNode, look: Look, whole: Paper): void {
  const link = label.firstElementChild as SVGAElement;
  const text = link.firstElementChild as SVGTextElement;
  const engraved = look === 'tab' && markLook() === 'figures';
  const size = engraved ? Math.round(whole.h * 0.46) : titleSize(node);
  // The dot a nameless body hangs from says nothing.
  const rows = look === 'tab' ? [[sayTab(node)]] : node.braceRoot ? [] : titleRows(node, showsWhole(node));
  set(link, 'href', node.url);
  (text.firstElementChild as SVGTitleElement).textContent = getNodeText(node) ?? '';
  text.setAttribute('font-size', String(size));
  const printed = look === 'slip' ? headFigure(node, rows, size) : null;
  // A print's words are its caption, and stand where a slip of their own would (view/picture.ts).
  const on = wordsOf(whole);
  const { paper } = on;
  const sheet = sheetOf(paper);
  const x = engraved ? tabInside(paper, node.rides?.edge).sigil : look === 'slip' ? (printed ? printed.size * 0.62 : sheet.x + sheet.w / 2) : look === 'tab' ? 0 : node.text?.fx ?? 0;
  // On a page of type the rows of a slip share the edge every other word is on.
  const flush = node.set && look === 'slip' && rows.length > 1 && !printed ? sheet.x + (size * CLOSE) / 2 : null;
  // Where a row starts over: at its first run, and either side of a slip whose marks hang off it.
  const startsAt = (row: Run[], at: number): number | null => {
    const hung = paper.hang && row[at].tone === 'mark';
    if (at && Boolean(paper.hang && row[at - 1].tone === 'mark') === Boolean(hung)) return null;
    if (!hung) return x;
    return at ? (sheet.x + sheet.w + paper.w / 2) / 2 : (sheet.x - paper.w / 2) / 2;
  };
  // The first row's baseline: a slip's rows stand about its middle, a disc's title one gap below it.
  const y = look === 'disc' ? (node.text?.fy ?? 0) + reachBelow(node) + size * 0.8 : on.y + size * 0.35 - ((rows.length - 1) * size * LEAD) / 2;
  const spans: SVGTSpanElement[] = [];
  rows.forEach((row, line) => row.forEach((run, at) => {
    const span = document.createElementNS(SVG, 'tspan');
    const from = startsAt(row, at);
    if (from !== null) span.setAttribute('x', String(Math.round((on.x + (flush ?? from)) * 10) / 10));
    if (flush !== null) span.style.textAnchor = 'start';
    if (!at) span.setAttribute('y', String(Math.round((y + line * size * LEAD) * 10) / 10));
    if (run.em) span.setAttribute('font-size', String(Math.round(size * run.em * 10) / 10));
    if (run.tone) span.dataset.tone = run.tone === 'mark' && look === 'slip' && !paper.hang && !printed ? 'sign' : run.tone;
    if (run.tone === 'mark') span.dataset.mark = figureOf(run.mark ?? run.text)?.ink ?? '';
    if (node.text?.color) span.setAttribute('fill', node.text.color);
    span.textContent = run.text;
    spans.push(span);
  }));
  while (text.lastElementChild instanceof SVGTSpanElement) text.lastElementChild.remove();
  text.append(...spans);
}
