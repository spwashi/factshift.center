import {
  getNodeCollection,
} from "../management/collection";
import {
  getLinkCollection,
  setLinkCollection,
} from "../../edges/management/collection";
import {
  clearNodeCollection,
  filterNodeCollection,
  pushUniqueNodes,
  replaceNodeCollection,
  trimNodeCollection,
} from "../management/mutation";
import type {
  FactshiftSimulationLink,
  FactshiftSimulationNode,
} from "../../../../ts/types/global";

function getLinkNodeId(
  endpoint: FactshiftSimulationLink["source"] | FactshiftSimulationLink["target"],
): string | number | undefined {
  if (typeof endpoint === "string" || typeof endpoint === "number") {
    return endpoint;
  }

  return endpoint?.id;
}

/**
 * Set the active nodes globally in `window.spwashi.nodes`.
 *
 * @param {Array} activeNodes - The array of nodes to be set globally.
 */
export function setNodeData(
  activeNodes: FactshiftSimulationNode[],
): FactshiftSimulationNode[] {
  return replaceNodeCollection(activeNodes);
}

/**
 * Push new nodes into the existing set of nodes, avoiding duplicates based on node `id`.
 *
 * @param {Array} newNodes - The array of new nodes to be added.
 */
export function pushNodeData(
  newNodes: FactshiftSimulationNode[],
): FactshiftSimulationNode[] {
  return pushUniqueNodes(newNodes);
}

/**
 * Remove all nodes globally from `window.spwashi.nodes`.
 */
export function removeAllNodes(): FactshiftSimulationNode[] {
  return clearNodeCollection();
}

/**
 * Remove all links globally from `window.spwashi.links`.
 */
export function removeAllLinks(): FactshiftSimulationLink[] {
  return setLinkCollection([]);
}

/**
 * Filter the global nodes based on the provided filter function.
 *
 * @param {Function} filter - The filter function to be applied on nodes.
 */
export function filterNodes(
  filter: (
    node: FactshiftSimulationNode,
    index: number,
    nodes: FactshiftSimulationNode[],
  ) => boolean,
): FactshiftSimulationNode[] {
  return filterNodeCollection(filter);
}

/**
 * Remove nodes and links of kind '__cluster'.
 */
export function removeClusterNodes(): FactshiftSimulationNode[] {
  const filteredNodes = getNodeCollection().filter(node => node.kind !== '__cluster');
  const filteredNodeIds = new Set(
    filteredNodes
      .map(node => node.id)
      .filter((id): id is string | number => id !== undefined),
  );
  const filteredLinks = getLinkCollection().filter(link => {
    const sourceId = getLinkNodeId(link.source);
    const targetId = getLinkNodeId(link.target);

    return filteredNodeIds.has(sourceId ?? "__missing-source__")
      && filteredNodeIds.has(targetId ?? "__missing-target__");
  });

  replaceNodeCollection(filteredNodes);
  setLinkCollection(filteredLinks);
  return filteredNodes;
}

/**
 * Remove a specific number of nodes from the global nodes.
 *
 * @param {number} amountToRemove - The number of nodes to remove.
 */
export function removeNodeCount(amountToRemove: number): FactshiftSimulationNode[] {
  return trimNodeCollection(amountToRemove);
}
