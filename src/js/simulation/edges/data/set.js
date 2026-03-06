import {
  clearLinkCollection,
  removeLinksForNode,
  retainLinksForNodes,
} from "../management/mutation.js";

export function removeAllLinks() {
  clearLinkCollection();
}

export function removeNodeEdges(d) {
  removeLinksForNode(d);
}

export function removeObsoleteEdges(nodes) {
  retainLinksForNodes(nodes);
}
