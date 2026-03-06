import {
  getNodeCollection,
  setNodeCollection,
} from "./collection";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

export function replaceNodeCollection(
  nodes: FactshiftSimulationNode[],
): FactshiftSimulationNode[] {
  return setNodeCollection(nodes);
}

export function pushNodes(...nodes: FactshiftSimulationNode[]): FactshiftSimulationNode[] {
  const currentNodes = getNodeCollection();
  currentNodes.push(...nodes);
  return currentNodes;
}

export function pushUniqueNodes(
  newNodes: FactshiftSimulationNode[],
): FactshiftSimulationNode[] {
  const currentNodes = getNodeCollection();
  const existingNodeIds = new Set(currentNodes.map(node => node.id));
  const uniqueNewNodes = newNodes.filter(node => !existingNodeIds.has(node.id));
  const updatedNodes = [...currentNodes, ...uniqueNewNodes];

  return setNodeCollection(updatedNodes);
}

export function clearNodeCollection(): FactshiftSimulationNode[] {
  return setNodeCollection([]);
}

export function filterNodeCollection(
  filter: (
    node: FactshiftSimulationNode,
    index: number,
    nodes: FactshiftSimulationNode[],
  ) => boolean,
): FactshiftSimulationNode[] {
  const filteredNodes = getNodeCollection().filter(filter);
  return setNodeCollection(filteredNodes);
}

export function trimNodeCollection(amountToRemove: number): FactshiftSimulationNode[] {
  const nodes = getNodeCollection();
  nodes.length = Math.max(0, nodes.length - amountToRemove);
  return setNodeCollection(nodes);
}

export function removeNodeFromCollection(
  node: FactshiftSimulationNode,
): FactshiftSimulationNode[] {
  const nodes = getNodeCollection();
  const index = nodes.indexOf(node);

  if (index !== -1) {
    nodes.splice(index, 1);
  }

  return nodes;
}
