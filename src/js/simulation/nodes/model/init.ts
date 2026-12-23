import type { FactshiftSimulationNode } from "../../../../ts/types/global";

import { getNodeIdWithCounts } from "../attr/id";
import { normalize } from "../data/normalize";
import { sortNodes } from "../data/sort";
import { savedStatesOf } from "../data/store";
import {
  pushUniqueNodes,
  replaceNodeCollection,
} from "../management/mutation";

export function initNodes(
  nodes: FactshiftSimulationNode[],
  isMutable = false,
): FactshiftSimulationNode[] {
  const nodeIdCounts = new Map<string, number>();
  nodes.forEach((node, i) => {
    node.id = getNodeIdWithCounts(node, i, nodeIdCounts);
  });
  const saved = savedStatesOf(nodes);
  const normalizedNodes = nodes.map((node, i) => normalize(node, i, { id: node.id, ...saved[i] }, isMutable) as FactshiftSimulationNode);

  const activeNodes = sortNodes(normalizedNodes);
  isMutable ? pushUniqueNodes(activeNodes) : replaceNodeCollection(activeNodes);
  return activeNodes;
}
