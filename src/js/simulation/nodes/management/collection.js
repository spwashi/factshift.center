function getSpwashiGlobal() {
  if (!window.spwashi) {
    window.spwashi = { nodes: [], links: [] };
  }

  window.spwashi.nodes = window.spwashi.nodes || [];
  window.spwashi.links = window.spwashi.links || [];

  return window.spwashi;
}

export function getNodeCollection() {
  return getSpwashiGlobal().nodes;
}

export function setNodeCollection(nodes) {
  getSpwashiGlobal().nodes = nodes;
  return nodes;
}

export function getLinkCollection() {
  return getSpwashiGlobal().links;
}

export function setLinkCollection(links) {
  getSpwashiGlobal().links = links;
  return links;
}

export function mapNodeCollection(fn) {
  return getNodeCollection().map(fn);
}

export function forEachNodeCollection(fn) {
  getNodeCollection().forEach(fn);
}
