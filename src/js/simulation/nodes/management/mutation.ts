import {
  getNodeCollection,
  setNodeCollection,
} from "./collection";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";
import { reconcileSelection } from "../../selection";

export function replaceNodeCollection(
  nodes: FactshiftSimulationNode[],
): FactshiftSimulationNode[] {
  const nextNodes = setNodeCollection(nodes);
  reconcileSelection(nextNodes);
  return nextNodes;
}

export function pushNodes(...nodes: FactshiftSimulationNode[]): FactshiftSimulationNode[] {
  const currentNodes = getNodeCollection();
  currentNodes.push(...nodes);
  reconcileSelection(currentNodes);
  return currentNodes;
}

export function pushUniqueNodes(
  newNodes: FactshiftSimulationNode[],
): FactshiftSimulationNode[] {
  const currentNodes = getNodeCollection();
  const existingNodeIds = new Set(currentNodes.map(node => node.id));
  const uniqueNewNodes = newNodes.filter(node => !existingNodeIds.has(node.id));
  const updatedNodes = [...currentNodes, ...uniqueNewNodes];

  const nextNodes = setNodeCollection(updatedNodes);
  reconcileSelection(nextNodes);
  return nextNodes;
}

export function clearNodeCollection(): FactshiftSimulationNode[] {
  const nextNodes = setNodeCollection([]);
  reconcileSelection(nextNodes);
  return nextNodes;
}

export function filterNodeCollection(
  filter: (
    node: FactshiftSimulationNode,
    index: number,
    nodes: FactshiftSimulationNode[],
  ) => boolean,
): FactshiftSimulationNode[] {
  const filteredNodes = getNodeCollection().filter(filter);
  const nextNodes = setNodeCollection(filteredNodes);
  reconcileSelection(nextNodes);
  return nextNodes;
}

export function trimNodeCollection(amountToRemove: number): FactshiftSimulationNode[] {
  const nodes = getNodeCollection();
  nodes.length = Math.max(0, nodes.length - amountToRemove);
  const nextNodes = setNodeCollection(nodes);
  reconcileSelection(nextNodes);
  return nextNodes;
}

export function removeNodeFromCollection(
  node: FactshiftSimulationNode,
): FactshiftSimulationNode[] {
  const nodes = getNodeCollection();
  const index = nodes.indexOf(node);

  if (index !== -1) {
    nodes.splice(index, 1);
  }

  reconcileSelection(nodes);
  return nodes;
}
