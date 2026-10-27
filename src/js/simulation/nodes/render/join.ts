import type { BaseType, Selection } from "d3";

import { getNodeColor, getNodeStrokeColor } from "../attr/colors";
import { makeCircle, updateCircle } from "../ui/circle";
import { makeImage, updateNodeImage } from "../ui/image";
import { makeRect } from "../ui/rect";
import { makeText, updateNodeTextSvg } from "../ui/text";
import type { SimulationElements } from "../../basic";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

type WrapperSelection = SimulationElements["wrapper"];
type NodeWrapperSelection = Selection<any, FactshiftSimulationNode, any, any>;
type JoinSelection = Selection<any, FactshiftSimulationNode, any, any>;

/** A node's name, with its place in a line's anatomy and its frame, when it has them. */
function nodeLabel(d: FactshiftSimulationNode): string {
  const parts = [String(d.name ?? d.identity ?? 'node')];
  const role = String(d.kind ?? '').split(' + ').slice(1).join(' ');
  if (role) parts.push(role);
  if (d.frame) parts.push(`[${d.frame}]`);
  return parts.join(', ');
}

export function updateNodes(
  g: WrapperSelection,
  nodes: FactshiftSimulationNode[],
): void {
  const wrapperSelection = g
      .select('.simulation-nodes')
      .selectAll<SVGGElement, FactshiftSimulationNode>('g.node-group')
      .data(nodes, d => d.id ?? '');

  wrapperSelection.join(enterNodes, updateJoinedNodes, removeNodes);
}

function enterNodes(enter: JoinSelection): NodeWrapperSelection {
  const outerG = enter.append('g')
    .classed('node-group', true)
    .attr('tabindex', 0)
    .attr('role', 'button')
    .attr('aria-label', nodeLabel)
    .attr('data-node-id', d => d.id ?? null)
    .attr('data-node-kind', d => d.kind ?? null)
    .attr('data-node-name', d => d.name ?? null);

  const image = outerG.append('g').classed('node-image', true);
  const node = outerG.append('g').classed('node-shape', true);
  const text = outerG.append('g').classed('node-label', true);

  makeImage(image as Parameters<typeof makeImage>[0]);
  makeCircle(node as Parameters<typeof makeCircle>[0]);
  makeRect(node as Parameters<typeof makeRect>[0]);
  node.append('text').classed('node-frame-label', true);
  makeText(text as Parameters<typeof makeText>[0]);

  return outerG;
}

function nodeTransform(d: FactshiftSimulationNode): string | null {
  const angle = d.angle;
  if (!angle) return null;
  return `rotate(${angle}, ${d.x ?? 0}, ${d.y ?? 0})`;
}

function updateJoinedNodes(outerG: NodeWrapperSelection): NodeWrapperSelection {
  outerG
    .classed('selected', d => !!d.selected)
    .attr('data-node-id', d => d.id ?? null)
    .attr('data-node-kind', d => d.kind ?? null)
    .attr('data-node-name', d => d.name ?? null)
    .attr('data-node-layer', d => d.layer?.join(' ') ?? null)
    .attr('aria-label', nodeLabel)
    .attr('transform', nodeTransform);

  const update = outerG.select('g.node-shape');
  const image = outerG.select('g.node-image');
  const text = outerG.select('g.node-label');

  updateCircle(update as unknown as Parameters<typeof updateCircle>[0]);
  updateNodeTextSvg(text as unknown as Parameters<typeof updateNodeTextSvg>[0]);
  updateNodeImage(image as unknown as Parameters<typeof updateNodeImage>[0]);

  // A node with a [ ] mode wears it as a frame: a square around the circle,
  // labelled with the mode at its top edge. Other nodes keep an empty rect.
  const frameHalf = (d: FactshiftSimulationNode): number => (d.r ?? 0) + 12;
  update
      .select('rect')
      .attr('stroke-width', d => (d.frame ? '1.5px' : '1px'))
      .attr('stroke', d => (d.frame ? null : getNodeStrokeColor(d)))
      .style('stroke', d => (d.frame ? 'var(--accent-color-main)' : null))
      .attr('fill', 'none')
      .attr('width', d => (d.frame ? frameHalf(d) * 2 : 0))
      .attr('height', d => (d.frame ? frameHalf(d) * 2 : 0))
      .attr('x', d => (d.x ?? 0) - (d.frame ? frameHalf(d) : (d.r ?? 0)))
      .attr('y', d => (d.y ?? 0) - (d.frame ? frameHalf(d) : (d.r ?? 0)));
  update
      .select('text.node-frame-label')
      .text(d => (d.frame ? `[${d.frame}]` : ''))
      .attr('x', d => (d.x ?? 0) - frameHalf(d))
      .attr('y', d => (d.y ?? 0) - frameHalf(d) - 4)
      .style('fill', 'var(--accent-color-main)')
      .attr('font-family', 'monospace')
      .attr('font-size', 12);

  return outerG;
}

function removeNodes(remove: NodeWrapperSelection): void {
  remove.remove();
}
