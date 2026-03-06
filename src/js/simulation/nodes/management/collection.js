import { ensureSpwashiInterface } from "../../../spwashi/interface.js";

export function getNodeCollection() {
  const spwashi = ensureSpwashiInterface();
  spwashi.nodes = spwashi.nodes || [];
  return spwashi.nodes;
}

export function setNodeCollection(nodes) {
  ensureSpwashiInterface().nodes = nodes;
  return nodes;
}

export function mapNodeCollection(fn) {
  return getNodeCollection().map(fn);
}

export function forEachNodeCollection(fn) {
  getNodeCollection().forEach(fn);
}
