import { ensureSpwashiInterface } from "../../../spwashi/interface.js";

export function getLinkCollection() {
  const spwashi = ensureSpwashiInterface();
  spwashi.links = spwashi.links || [];
  return spwashi.links;
}

export function setLinkCollection(links) {
  ensureSpwashiInterface().links = links;
  return links;
}

export function forEachLinkCollection(fn) {
  getLinkCollection().forEach(fn);
}

export function mapLinkCollection(fn) {
  return getLinkCollection().map(fn);
}
