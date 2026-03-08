import type { BaseType, Selection } from "d3";

import { getNodeText } from "../attr/colors";
import { createTextDragBehavior } from "../handling/text";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

type NodeGroupSelection = Selection<SVGGElement, FactshiftSimulationNode, BaseType, unknown>;
type TextLineDatum = {
  node: FactshiftSimulationNode
  i: number
  text: string
};

function getNodeTextLines(node: FactshiftSimulationNode): TextLineDatum[] {
  const text = getNodeText(node);
  if (!text) return [];

  return text.split('\n').map((line, i) => ({ node, i, text: line }));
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
        .attr('font-size', d => d.text?.fontSize ?? d.r ?? 0)
        .call(createTextDragBehavior());

    text.selectAll('tspan')
        .data(d => getNodeTextLines(d))
        .join(
            enter => enter.append('tspan')
                .attr('text-anchor', 'middle')
                .attr('dy', d => (d.node.r ?? 0) * 2)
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
        .attr('y', d => (
          (d.y ?? 0)
          + (d.text?.fy ?? 0)
          - (getNodeTextLines(d).length * (d.r ?? 0)) / 2
        ))
        .attr('font-size', d => d.text?.fontSize ?? d.r ?? 0);

    text.selectAll('tspan')
        .data(d => getNodeTextLines(d))
        .join(
            enter => enter.append('tspan')
                .attr('text-anchor', 'middle')
                .attr('dy', d => (d.node.r ?? 0) * 2)
                .attr('dx', 0)
                .text(d => d.text),
            update => update.text(d => d.text),
            exit => exit.remove()
        )
        .attr('fill', d => d.node.text?.color || 'var(--text-color)')
        .attr('x', d => (d.node.x ?? 0) + (d.node.text?.fx ?? 0));

    return g;
}
