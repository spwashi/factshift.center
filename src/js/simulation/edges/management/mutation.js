import {
  getLinkCollection,
  setLinkCollection,
} from "./collection.js";

export function replaceLinkCollection(links) {
  return setLinkCollection(links);
}

export function appendLinks(...newLinks) {
  const currentLinks = getLinkCollection();
  currentLinks.push(...newLinks);
  return currentLinks;
}

export function clearLinkCollection() {
  return setLinkCollection([]);
}

export function filterLinkCollection(filter) {
  const filteredLinks = getLinkCollection().filter(filter);
  return setLinkCollection(filteredLinks);
}

export function removeLinksForNode(node) {
  return filterLinkCollection(link => link.source !== node && link.target !== node);
}

export function retainLinksForNodes(nodes) {
  return filterLinkCollection(link => nodes.includes(link.source) && nodes.includes(link.target));
}
