import type { FactshiftSimulationNode } from "../../../../ts/types/global";

import { getSpwashiItem, setSpwashiItem } from "../../../spwashi/storage";
import { getAllNodes } from "./selectors/multiple";

export const cacheNode = (node: FactshiftSimulationNode): void => {
  void node;
  setSpwashiItem('nodes', getAllNodes());
}

export const readNodePosition = (
  node: Pick<FactshiftSimulationNode, "id">,
): Partial<FactshiftSimulationNode> => {
  const nodes = getSpwashiItem<FactshiftSimulationNode[]>('nodes') || [];
  const readNode = nodes.find(n => n.id === node.id);
  if (readNode) return readNode;
  return {};
}
