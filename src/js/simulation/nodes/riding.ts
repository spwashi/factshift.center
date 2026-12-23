// A mark's tab rides its word (view/slip.ts): it is seated against the slip
// before every frame, so the word carries it and no force pulls it off. A hand
// may lift one, and let go it is back on its word.
import { paperFor, paperOn } from "./attr/paper";
import { edgeOf, lookOf, markLook, tabSeat, type Sides, type Spot } from "../../../ts/simulation/view/slip";
import { wordsOf } from "../../../ts/simulation/view/picture";
import type { FactshiftSimulationNode } from "../../../ts/types/global";

/** The name under a disc. */
const NAME_H = 20;
/** The room a word takes where it stands, or anywhere else: its slip and its tabs, or its disc and the name under it. */
export function roomOf(node: FactshiftSimulationNode, { x, y }: Spot = { x: node.x ?? 0, y: node.y ?? 0 }): { x: number; y: number; width: number; height: number } {
  if (lookOf(node) === 'disc') {
    const r = node.r ?? 16;
    return { x: x - Math.max(r, 24), y: y - r, width: Math.max(r, 24) * 2, height: r * 2 + NAME_H };
  }
  const { w, h } = paperOn(node);
  const { before, after } = wornBy(node);
  return { x: x - w / 2 - before, y: y - h / 2, width: w + before + after, height: h };
}

// How wide the tabs on either side of a word are, together.
const worn = new WeakMap<FactshiftSimulationNode, Sides>();
/** How far a word's tabs reach past its slip on either side. */
export const wornBy = (node: FactshiftSimulationNode): Sides => worn.get(node) ?? { before: 0, after: 0 };
const seats = new WeakMap<FactshiftSimulationNode, Spot & { label: string }>();

/** Where a tab goes back to when it is let go, and whose word that is. Nothing for a node that rides no word. */
export const seatOnWord = (node: FactshiftSimulationNode): (Spot & { label: string }) | undefined => (node.rides ? seats.get(node) : undefined);

export function seatTabs(nodes: readonly FactshiftSimulationNode[]): void {
  const riders = nodes.filter(node => node.rides);
  if (!riders.length) return;
  const words = new Map<string, FactshiftSimulationNode>();
  const ids = new Set(riders.map(node => node.rides!.on));
  for (const node of nodes) if (ids.has(String(node.id))) words.set(String(node.id), node);
  for (const word of words.values()) worn.set(word, { before: 0, after: 0 });
  for (const node of riders.sort((a, b) => a.rides!.index - b.rides!.index)) {
    const { on, edge } = node.rides!;
    const word = words.get(on);
    if (!word) continue;
    // A mark stands by its word, which on a print is the caption.
    const { x, y: row, paper: slip } = wordsOf(paperOn(word));
    node.r = slip.h / 2;
    const tab = paperFor(node);
    const tabs = worn.get(word)!;
    // A mark set as type stands on the line its word stands on, the first of two when the mode took a row.
    const y = (word.y ?? 0) + row + (markLook() === 'figures' ? 0 : slip.row ?? 0);
    const seat = { x: (word.x ?? 0) + x + tabSeat(edge, tabs[edge], slip, tab), y, label: String(word.name ?? '') };
    tabs[edge] += tab.w;
    seats.set(node, seat);
    if (node.fx != null) continue;
    node.x = seat.x;
    node.y = seat.y;
    node.vx = node.vy = 0;
  }
}

/** Where a line from this node toward a point comes out: at its slip's edge, past any tabs there, or at its disc's rim. */
export function leave(node: FactshiftSimulationNode, toward: Spot, gap = 0): Spot {
  const heart = { x: node.x ?? 0, y: node.y ?? 0 };
  if (lookOf(node) !== 'disc') return edgeOf(heart, toward, paperOn(node), gap, worn.get(node));
  const length = Math.hypot(toward.x - heart.x, toward.y - heart.y);
  const at = length ? Math.min(1, ((node.r ?? 0) + gap) / length) : 0;
  return { x: heart.x + (toward.x - heart.x) * at, y: heart.y + (toward.y - heart.y) * at };
}
