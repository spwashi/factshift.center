import type { FactshiftSimulationNode } from "../../../../ts/types/global";

import { getNodeId } from "../attr/id";
import { normalize } from "../data/normalize";
import { sortNodes } from "../data/sort";
import { readNodePosition } from "../data/store";
import {
  pushUniqueNodes,
  replaceNodeCollection,
} from "../management/mutation";

export function initNodes(
  nodes: FactshiftSimulationNode[],
  isMutable = false,
): FactshiftSimulationNode[] {
  const normalizedNodes = nodes.map((node, i) => {
    const nodeId = getNodeId(node, i);
    node.id = nodeId;
    const nodeWithId = node as FactshiftSimulationNode & { id: string | number };
    const readNode = readNodePosition({ id: nodeId });

    return normalize(
      nodeWithId,
      i,
      { id: nodeId, ...readNode },
      isMutable,
    ) as FactshiftSimulationNode;
  });

  const activeNodes = sortNodes(normalizedNodes);
  isMutable ? pushUniqueNodes(activeNodes) : replaceNodeCollection(activeNodes);
  return activeNodes;
}
