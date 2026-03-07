import type { FactshiftSimulationNode } from "../../../../ts/types/global";

export function sortNodes(
  nodes: FactshiftSimulationNode[],
): FactshiftSimulationNode[] {
  return nodes.sort((a, b) => (a.z ?? 0) - (b.z ?? 0));
}
