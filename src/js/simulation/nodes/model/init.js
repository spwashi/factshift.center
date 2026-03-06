import { getNodeId } from "../attr/id.js";
import { normalize } from "../data/normalize.js";
import { sortNodes } from "../data/sort.js";
import { readNodePosition } from "../data/store.js";
import {
  pushUniqueNodes,
  replaceNodeCollection,
} from "../management/mutation.js";

export function initNodes(nodes, isMutable = false) {
  const normalizedNodes = nodes.map((node, i) => {
    const nodeId = getNodeId(node, i);
    const readNode = readNodePosition({ id: nodeId });

    return normalize(node, i, { id: nodeId, ...readNode }, isMutable);
  });

  const activeNodes = sortNodes(normalizedNodes);
  isMutable ? pushUniqueNodes(activeNodes) : replaceNodeCollection(activeNodes);
  return activeNodes;
}
