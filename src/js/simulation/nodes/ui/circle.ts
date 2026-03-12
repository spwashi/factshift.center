import type { BaseType, Selection } from "d3";

import {
  createCircleDragBehavior,
  handleCircleInteraction,
} from "../handling/circle";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

type NodeGroupSelection = Selection<SVGGElement, FactshiftSimulationNode, BaseType, unknown>;

function getNodeColorIndexAttr(node: FactshiftSimulationNode): string | null {
  if (node.color) return null;
  return 'spwashi-datum-' + ((node.colorindex ?? 0) % 13);
}

export function makeCircle(g: NodeGroupSelection) {
  return g
      .append('circle')
      .attr('data-colorindex', getNodeColorIndexAttr)
      .attr('r', d => d.r ?? 1)
      .attr('fill', d => d.color ?? null)
      .attr('cx', d => d.x ?? 0)
      .attr('cy', d => d.y ?? 0)
      .call(createCircleDragBehavior())
      .on('click', handleCircleInteraction)
      .on('keydown', handleCircleInteraction);
}

export function updateCircle(update: NodeGroupSelection) {
  update
      .select('circle')
      .attr('stroke', d => d.stroke ?? null)
      .attr('stroke-width', d => d.strokeWidth ?? 5)
      .attr('fill', d => d.color ?? null)
      .attr('data-colorindex', getNodeColorIndexAttr)
      .attr('data-selected', d => d.selected ? '' : null)
      .attr('cx', d => d.x ?? 0)
      .attr('r', d => d.r ?? 1)
      .attr('cy', d => d.y ?? 0);

  return update;
}
