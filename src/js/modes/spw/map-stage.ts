// What the document map does with a file's lines and with the stage it is
// drawn over, apart from the canvas so it can be checked alone (file-map.ts).
//
// A file's `#>` line opens a frame, and the `#:` lines under it (#:kind
// #!alignment, #:intent #!stance) say what the frame is. They are not lines
// of their own, so they take no cell: they are said under the title of the
// frame's first cell, where the frame is named.
//
// The map is drawn on a stage that may hold other things: a band the held
// line was read under (^node{…}), nodes a hand placed or saved, what a wonder
// prompt drew. Left where they were, they sit over whatever cell now lies
// there, as if that line held them. So the map sets them aside while it is
// shown and puts them back when it is put away. A band read under the held
// line is not put back: it comes again with that line.

export interface MapEntry {
  line: string;
  frame: string;
  /** The `#:` lines of the frame this entry opens; empty for every later entry of the frame. */
  headers: string[];
}

/** A file's lines as the map's cells: `#>` frames them, and `#:` lines go to their frame's first cell. */
export function readFrames(lines: readonly string[]): MapEntry[] {
  const entries: MapEntry[] = [];
  let frame = "";
  // The frame's own headers, until its first line takes them.
  let pending: string[] = [];
  let opener: MapEntry | null = null;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("#>")) {
      frame = line.slice(2).trim() || line;
      pending = [];
      opener = null;
      continue;
    }
    if (line.startsWith("#:")) {
      if (opener) opener.headers.push(line);
      else pending.push(line);
      continue;
    }
    const entry: MapEntry = { line: raw, frame, headers: opener ? [] : pending };
    if (!opener) {
      opener = entry;
      pending = [];
    }
    entries.push(entry);
  }
  return entries;
}

/** A frame's headers as one line under its first cell's title: `#:kind #!alignment · #:intent #!stance`. */
export const headerLine = (headers: readonly string[]): string => headers.join(" · ");

interface StageNode { id?: unknown; kind?: unknown }
interface StageLink { source: unknown; target: unknown; kind?: unknown }
interface StageRegion { id: string }
export interface Stage<N extends StageNode, L extends StageLink, R extends StageRegion> {
  nodes: N[];
  links: L[];
  regions: R[];
}

// A kind is written as roles joined by " + " (anatomy + part, reading + word).
const kindHas = (kind: unknown, part: string): boolean => String(kind ?? "").split(" + ").includes(part);
const endId = (end: unknown): string => String(typeof end === "object" && end ? (end as StageNode).id : end);
/** The map's own: its nodes and its regions, and a held line's anatomy, which the map takes the place of. */
const isMapId = (id: unknown): boolean => /^(map|world|field|field-bloom):/.test(String(id ?? ""));
export const isMapRegionId = (id: string): boolean => /^(map-cluster|world-cell|world-head|world):/.test(id);
const isLineOwn = (kind: unknown, id: unknown): boolean =>
  kindHas(kind, "anatomy") || kindHas(kind, "reading") || /^(anatomy|reading)(:|$)/.test(String(id ?? ""));

/**
 * Split the stage as the map opens: what the map draws over (everything that
 * is neither the map's nor the held line's own) is set aside, and what stays
 * is only the map's. The held line's anatomy and reading are dropped: the map
 * stands in for the line, and holding it again draws them again.
 */
export function setAsideForMap<N extends StageNode, L extends StageLink, R extends StageRegion>(stage: Stage<N, L, R>): { stays: Stage<N, L, R>; aside: Stage<N, L, R> } {
  const asideNode = (node: N) => !isMapId(node.id) && !isLineOwn(node.kind, node.id);
  const asideIds = new Set(stage.nodes.filter(asideNode).map(node => String(node.id)));
  const mapLink = (link: L) => isMapId(endId(link.source)) || isMapId(endId(link.target));
  return {
    stays: {
      nodes: stage.nodes.filter(node => isMapId(node.id)),
      links: stage.links.filter(link => mapLink(link) && !asideIds.has(endId(link.source)) && !asideIds.has(endId(link.target))),
      regions: stage.regions.filter(region => isMapRegionId(region.id)),
    },
    aside: {
      nodes: stage.nodes.filter(asideNode),
      links: stage.links.filter(link => !mapLink(link) && !isLineOwn(link.kind, "") && asideIds.has(endId(link.source)) && asideIds.has(endId(link.target))),
      regions: stage.regions.filter(region => !isMapRegionId(region.id) && !isLineOwn("", region.id)),
    },
  };
}

/** Put back what the map set aside, beside what the stage holds now; nothing is drawn twice, and a link only between nodes that are there. */
export function restoreAside<N extends StageNode, L extends StageLink, R extends StageRegion>(stage: Stage<N, L, R>, aside: Stage<N, L, R>): Stage<N, L, R> {
  const ids = new Set(stage.nodes.map(node => String(node.id)));
  const nodes = [...stage.nodes, ...aside.nodes.filter(node => !ids.has(String(node.id)))];
  const present = new Set(nodes.map(node => String(node.id)));
  const links = [...stage.links, ...aside.links.filter(link => present.has(endId(link.source)) && present.has(endId(link.target)) && !stage.links.includes(link))];
  const regionIds = new Set(stage.regions.map(region => region.id));
  return { nodes, links, regions: [...stage.regions, ...aside.regions.filter(region => !regionIds.has(region.id))] };
}
