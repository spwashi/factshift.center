import {
  getNodeCollection,
  setNodeCollection,
} from "./collection.js";

export function replaceNodeCollection(nodes) {
  return setNodeCollection(nodes);
}

export function pushNodes(...nodes) {
  const currentNodes = getNodeCollection();
  currentNodes.push(...nodes);
  return currentNodes;
}

export function pushUniqueNodes(newNodes) {
  const currentNodes = getNodeCollection();
  const existingNodeIds = new Set(currentNodes.map(node => node.id));
  const uniqueNewNodes = newNodes.filter(node => !existingNodeIds.has(node.id));
  const updatedNodes = [...currentNodes, ...uniqueNewNodes];

  return setNodeCollection(updatedNodes);
}

export function clearNodeCollection() {
  return setNodeCollection([]);
}

export function filterNodeCollection(filter) {
  const filteredNodes = getNodeCollection().filter(filter);
  return setNodeCollection(filteredNodes);
}

export function trimNodeCollection(amountToRemove) {
  const nodes = getNodeCollection();
  nodes.length = Math.max(0, nodes.length - amountToRemove);
  return setNodeCollection(nodes);
}

export function removeNodeFromCollection(node) {
  const nodes = getNodeCollection();
  const index = nodes.indexOf(node);

  if (index !== -1) {
    nodes.splice(index, 1);
  }

  return nodes;
}
