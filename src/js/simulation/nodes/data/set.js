import {
  getNodeCollection,
} from "../management/collection.js";
import {
  getLinkCollection,
  setLinkCollection,
} from "../../edges/management/collection.js";
import {
  clearNodeCollection,
  filterNodeCollection,
  pushUniqueNodes,
  replaceNodeCollection,
  trimNodeCollection,
} from "../management/mutation.js";

/**
 * Set the active nodes globally in `window.spwashi.nodes`.
 *
 * @param {Array} activeNodes - The array of nodes to be set globally.
 */
export function setNodeData(activeNodes) {
  replaceNodeCollection(activeNodes);
}

/**
 * Push new nodes into the existing set of nodes, avoiding duplicates based on node `id`.
 *
 * @param {Array} newNodes - The array of new nodes to be added.
 */
export function pushNodeData(newNodes) {
  pushUniqueNodes(newNodes);
}

/**
 * Remove all nodes globally from `window.spwashi.nodes`.
 */
export function removeAllNodes() {
  clearNodeCollection();
}

/**
 * Remove all links globally from `window.spwashi.links`.
 */
export function removeAllLinks() {
  setLinkCollection([]);
}

/**
 * Filter the global nodes based on the provided filter function.
 *
 * @param {Function} filter - The filter function to be applied on nodes.
 */
export function filterNodes(filter) {
  filterNodeCollection(filter);
}

/**
 * Remove nodes and links of kind '__cluster'.
 */
export function removeClusterNodes() {
  const filteredNodes = getNodeCollection().filter(node => node.kind !== '__cluster');
  const filteredLinks = getLinkCollection().filter(link => link.source.kind !== '__cluster' && link.target.kind !== '__cluster');

  replaceNodeCollection(filteredNodes);
  setLinkCollection(filteredLinks);
}

/**
 * Remove a specific number of nodes from the global nodes.
 *
 * @param {number} amountToRemove - The number of nodes to remove.
 */
export function removeNodeCount(amountToRemove) {
  trimNodeCollection(amountToRemove);
}
