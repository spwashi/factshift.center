import {
  clearLinkCollection,
  removeLinksForNode,
  retainLinksForNodes,
} from "../management/mutation";
import type {
  FactshiftSimulationLink,
  FactshiftSimulationNode,
} from "../../../../ts/types/global";

export function removeAllLinks(): FactshiftSimulationLink[] {
  return clearLinkCollection();
}

export function removeNodeEdges(
  node: FactshiftSimulationNode,
): FactshiftSimulationLink[] {
  return removeLinksForNode(node);
}

export function removeObsoleteEdges(
  nodes: FactshiftSimulationNode[],
): FactshiftSimulationLink[] {
  return retainLinksForNodes(nodes);
}
