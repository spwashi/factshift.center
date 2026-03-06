function getSpwashiGlobal() {
  if (!window.spwashi) {
    window.spwashi = { nodes: [], links: [] };
  }

  window.spwashi.nodes = window.spwashi.nodes || [];

  return window.spwashi;
}

export function getNodeCollection() {
  return getSpwashiGlobal().nodes;
}

export function setNodeCollection(nodes) {
  getSpwashiGlobal().nodes = nodes;
  return nodes;
}

export function mapNodeCollection(fn) {
  return getNodeCollection().map(fn);
}

export function forEachNodeCollection(fn) {
  getNodeCollection().forEach(fn);
}
