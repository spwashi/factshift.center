import type { FactshiftSimulationNode } from "../../../../ts/types/global";

import { getSpwashiItem, setSpwashiItem } from "../../../spwashi/storage";
import { getAllNodes } from "./selectors/multiple";
import { savedKeyOf, savedStateFor } from "../../../../ts/simulation/saved-state";

let pendingNodeCacheHandle: number | null = null;

function flushNodeCache(): void {
  pendingNodeCacheHandle = null;
  // Pictures are kept by their words (pictures.ts), not a second time here.
  setSpwashiItem('nodes', getAllNodes().map(node => (node.image?.href ? { ...node, image: {} } : node)));
}

export function cacheNodes(
  nodes: FactshiftSimulationNode[] = [],
): void {
  void nodes;

  if (pendingNodeCacheHandle !== null) {
    return;
  }

  pendingNodeCacheHandle = window.setTimeout(flushNodeCache, 0);
}

/**
 * Keep every node now, not on the next turn: the page may be left at once, and
 * a size changed just before is still there on the way back.
 */
export function cacheNodesNow(): void {
  if (pendingNodeCacheHandle !== null) window.clearTimeout(pendingNodeCacheHandle);
  flushNodeCache();
}

export const cacheNode = (node: FactshiftSimulationNode): void => {
  cacheNodes([node]);
}

// A node meets what was saved of it once a visit, when it first comes to the
// canvas. After that the node in hand is the newer of the two.
const met = new Set<string>();

/** What was saved of each of these nodes that has not met it yet. The list is read once, and only when one asks. */
export function savedStatesOf(nodes: FactshiftSimulationNode[]): Array<Partial<FactshiftSimulationNode>> {
  let saved: Map<string, FactshiftSimulationNode> | null = null;
  return nodes.map(node => {
    const key = savedKeyOf(node);
    if (met.has(key)) return {};
    met.add(key);
    saved ??= new Map((getSpwashiItem<FactshiftSimulationNode[]>('nodes') || []).map(each => [String(each.id), each]));
    return savedStateFor(node, saved.get(String(node.id)));
  });
}
