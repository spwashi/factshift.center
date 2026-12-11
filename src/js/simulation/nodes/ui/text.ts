import { getNodeText } from "../attr/colors";
import { titleLines } from "../attr/title-lines";
import { createTextDragBehavior } from "../handling/text";
import type { NodeGroupSelection } from "./selection";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

type TextLineDatum = {
  node: FactshiftSimulationNode
  i: number
  text: string
};

// A title sits one gap below its circle and is sized by the node's role, not
// its radius, so a grown node does not shout and a small one is still read:
// the line's word 16 (a nested one 13), a part 13, a scene or a concept 12, a
// charge 11, any other node 11 to 16 by its size. A title set on the node
// keeps its size, between 10 and 20. A long title ends in an ellipsis unless
// its node is selected or titles are being named (tap-mode.ts); its whole
// text is its tooltip. A node that asks to wrap (a sentence, a field, a dated
// entry: line-anatomy.ts) wraps at spaces instead (attr/title-lines.ts).
const GAP = 4;
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/** A title's size: its role's, grown or shrunk with how much a shader has it show (physics-shader.ts). */
function titleSize(node: FactshiftSimulationNode): number {
  const base = roleTitleSize(node);
  return node.salience === undefined ? base : clamp(Math.round(base * Math.sqrt(node.salience)), 9, 24);
}

function roleTitleSize(node: FactshiftSimulationNode): number {
  if (node.text?.fontSize) return clamp(node.text.fontSize, 10, 20);
  const kind = String(node.kind ?? '');
  const nested = String(node.id ?? '').split(':').length > 2;
  if (kind.endsWith('+ word')) return nested ? 13 : 16;
  if (kind.endsWith('+ part')) return 13;
  if (kind.endsWith('+ scene') || kind.endsWith('+ concept')) return 12;
  if (kind.endsWith('+ charge')) return 11;
  return clamp(Math.round((node.r ?? 14) * 0.8), 11, 16);
}

const showsWhole = (node: FactshiftSimulationNode) =>
  Boolean(node.selected) || document.body?.dataset.tapMode === 'names';

function getNodeTextLines(node: FactshiftSimulationNode): TextLineDatum[] {
  const text = getNodeText(node);
  if (!text) return [];
  return titleLines(text, node.wrap, showsWhole(node)).map((line, i) => ({ node, i, text: line }));
}

// A node with a [ ] mode wears a frame this far past its circle (join.ts);
// its title sits one gap below the frame, not across the frame's edge.
const FRAME_PAD = 12;
const reachBelow = (node: FactshiftSimulationNode) => (node.r ?? 0) + (node.frame ? FRAME_PAD : 0) + GAP;

/** The first line's baseline: one gap below the circle (or its frame), the size's ascent lower. */
const titleY = (node: FactshiftSimulationNode) =>
  (node.y ?? 0) + (node.text?.fy ?? 0) + reachBelow(node) + titleSize(node) * 0.8;

/** How far below a node's center its title ends, so a line leaving it downward can start past the title (edges.ts). */
export function titleBottom(node: FactshiftSimulationNode): number {
  const lines = getNodeTextLines(node).length;
  return (node.text?.fy ?? 0) + reachBelow(node) + (lines ? titleSize(node) * (1 + 1.2 * (lines - 1)) + GAP : 0);
}

function getNodeHref(node: FactshiftSimulationNode): string | null {
  return node.url ?? null;
}

// Function to create text elements and add drag interactions
export function makeText(g: NodeGroupSelection) {
    const a = g.append('a')
        .attr('href', getNodeHref)
        .attr('target', d => '_blank');

    const text = a.append('text')
        .attr('x', d => d.x ?? 0)
        .attr('font-size', d => titleSize(d))
        .call(createTextDragBehavior());
    text.append('title').text(d => getNodeText(d) ?? '');

    text.selectAll('tspan')
        .data(d => getNodeTextLines(d))
        .join(
            enter => enter.append('tspan')
                .attr('text-anchor', 'middle')
                .attr('dy', d => (d.i ? '1.2em' : 0))
                .attr('dx', 0)
                .text(d => d.text),
            update => update
                .text(d => d.text),
            exit => exit.remove()
        );

    return g;
}

// Function to update text elements and tspan content
export function updateNodeTextSvg(g: NodeGroupSelection) {
    const a = g.select('a')
        .attr('href', getNodeHref);

    const text = a.select('text')
        .attr('x', d => (d.x ?? 0) + (d.text?.fx ?? 0))
        .attr('y', d => titleY(d))
        .attr('font-size', d => titleSize(d));
    text.select('title').text(d => getNodeText(d) ?? '');

    text.selectAll('tspan')
        .data(d => getNodeTextLines(d))
        .join(
            enter => enter.append('tspan')
                .attr('text-anchor', 'middle')
                .attr('dy', d => (d.i ? '1.2em' : 0))
                .attr('dx', 0)
                .text(d => d.text),
            update => update.text(d => d.text),
            exit => exit.remove()
        )
        .attr('fill', d => d.node.text?.color || 'var(--text-color)')
        .attr('x', d => (d.node.x ?? 0) + (d.node.text?.fx ?? 0));

    return g;
}
