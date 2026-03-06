function getSpwashiGlobal() {
  if (!window.spwashi) {
    window.spwashi = { nodes: [], links: [] };
  }

  window.spwashi.links = window.spwashi.links || [];

  return window.spwashi;
}

export function getLinkCollection() {
  return getSpwashiGlobal().links;
}

export function setLinkCollection(links) {
  getSpwashiGlobal().links = links;
  return links;
}

export function forEachLinkCollection(fn) {
  getLinkCollection().forEach(fn);
}

export function mapLinkCollection(fn) {
  return getLinkCollection().map(fn);
}
