// Whether the canvas is saved: what this browser keeps (the node list save
// writes) against what is on the canvas, by each node's id, name and size,
// not its place, which the physics moves all the time. Said as an end state:
// "saved 2 min ago", "unsaved changes", or "not saved".
import { getAllNodes } from "../simulation/nodes/data/selectors/multiple";
import { getSpwashiItem } from "../spwashi/storage";
import type { FactshiftSimulationNode } from "../../ts/types/global";

const SAVED_AT = 'factshift.saved-at';

const signature = (nodes: FactshiftSimulationNode[]): string =>
  JSON.stringify(nodes.map(node => [String(node.id ?? ''), String(node.name ?? ''), Math.round(node.r ?? 0)]).sort());

/** Note when the canvas was saved (the save handlers call this). */
export function markSaved(): void {
  try {
    localStorage.setItem(SAVED_AT, String(Date.now()));
  } catch {
    // A private window keeps nothing.
  }
}

function savedAgo(): string {
  let at = 0;
  try {
    at = Number(localStorage.getItem(SAVED_AT) ?? 0);
  } catch {
    // Nothing kept.
  }
  if (!at) return 'saved';
  const minutes = Math.floor((Date.now() - at) / 60000);
  if (minutes < 1) return 'saved just now';
  if (minutes < 60) return `saved ${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `saved ${hours} h ago` : 'saved';
}

export function saveStatus(): string {
  const saved = (getSpwashiItem<FactshiftSimulationNode[]>('parameters.nodes-input') || []);
  const now = getAllNodes();
  if (!saved.length) return now.length ? 'not saved' : '';
  return signature(saved) === signature(now) ? savedAgo() : 'unsaved changes';
}
