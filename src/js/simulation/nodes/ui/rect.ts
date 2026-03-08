import type { BaseType, Selection } from "d3";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

type NodeGroupSelection = Selection<SVGGElement, FactshiftSimulationNode, BaseType, unknown>;

export function makeRect(g: NodeGroupSelection) {
  return g
    .append('rect')
}
