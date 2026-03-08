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

export function updateNodes(
  g: WrapperSelection,
  nodes: FactshiftSimulationNode[],
): void {
  const wrapperSelection = g
      .select('.nodes')
      .selectAll<SVGGElement, FactshiftSimulationNode>('g.wrapper')
      .data(nodes, d => d.id ?? '');

  wrapperSelection.join(enterNodes, updateJoinedNodes, removeNodes);
}

function enterNodes(enter: JoinSelection): NodeWrapperSelection {
  const outerG = enter.append('g').classed('wrapper', true);

  const image = outerG.append('g').classed('image', true);
  const node = outerG.append('g').classed('node', true);
  const text = outerG.append('g').classed('text', true);

  makeImage(image as Parameters<typeof makeImage>[0]);
  makeCircle(node as Parameters<typeof makeCircle>[0]);
  makeRect(node as Parameters<typeof makeRect>[0]);
  makeText(text as Parameters<typeof makeText>[0]);

  return outerG;
}

function updateJoinedNodes(outerG: NodeWrapperSelection): NodeWrapperSelection {
  const update = outerG.select('g.node');
  const image = outerG.select('g.image');
  const text = outerG.select('g.text');

  updateCircle(update as unknown as Parameters<typeof updateCircle>[0]);
  updateNodeTextSvg(text as unknown as Parameters<typeof updateNodeTextSvg>[0]);
  updateNodeImage(image as unknown as Parameters<typeof updateNodeImage>[0]);

  update
      .select('rect')
      .attr('stroke-width', '1px')
      .attr('fill', getNodeColor)
      .attr('stroke', getNodeStrokeColor)
      .attr('fill', 'none')
      .attr('x', d => (d.x ?? 0) - (d.r ?? 0))
      .attr('y', d => (d.y ?? 0) - (d.r ?? 0));

  return outerG;
}

function removeNodes(remove: NodeWrapperSelection): void {
  remove.select('g.node').remove();
  remove.select('g.text').remove();
  remove.select('g.image').remove();
}
