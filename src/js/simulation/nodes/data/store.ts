import type { FactshiftSimulationNode } from "../../../../ts/types/global";

import { getSpwashiItem, setSpwashiItem } from "../../../spwashi/storage";
import { getAllNodes } from "./selectors/multiple";

let pendingNodeCacheHandle: number | null = null;

function flushNodeCache(): void {
  pendingNodeCacheHandle = null;
  setSpwashiItem('nodes', getAllNodes());
}

export function cacheNodes(
  nodes: FactshiftSimulationNode[] = [],
): void {
  void nodes;

  if (pendingNodeCacheHandle !== null) {
    return;
  }

  pendingNodeCacheHandle = window.setTimeout(flushNodeCache, 0);
}

export const cacheNode = (node: FactshiftSimulationNode): void => {
  cacheNodes([node]);
}

export const readNodePosition = (
  node: Pick<FactshiftSimulationNode, "id">,
): Partial<FactshiftSimulationNode> => {
  const nodes = getSpwashiItem<FactshiftSimulationNode[]>('nodes') || [];
  const readNode = nodes.find(n => n.id === node.id);
  if (readNode) return readNode;
  return {};
}
