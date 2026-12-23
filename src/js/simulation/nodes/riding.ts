// A mark's tab rides its word (view/slip.ts): it is seated against the slip
// before every frame, so the word carries it and no force pulls it off. A hand
// may lift one, and let go it is back on its word.
import { paperOn } from "./attr/paper";
import { edgeOf, lookOf, tabOf, tabSeat, type Spot, type Worn } from "../../../ts/simulation/view/slip";
import { getSpwashiNodeImageHref } from "../../spwashi/simulation-state";
import type { FactshiftSimulationNode } from "../../../ts/types/global";

const worn = new WeakMap<FactshiftSimulationNode, Worn>();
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
  for (const node of riders) {
    const { on, edge, index } = node.rides!;
    const word = words.get(on);
    if (!word) continue;
    const tabs = worn.get(word)!;
    tabs[edge] = Math.max(tabs[edge], index + 1);
    const slip = paperOn(word);
    const seat = { x: (word.x ?? 0) + tabSeat(edge, index, slip, tabOf(slip.h)), y: word.y ?? 0, label: String(word.name ?? '') };
    seats.set(node, seat);
    if (node.fx != null) continue;
    node.r = slip.h / 2;
    node.x = seat.x;
    node.y = seat.y;
    node.vx = node.vy = 0;
  }
}

/** Where a line from this node toward a point comes out: at its slip's edge, past any tabs there, or at its disc's rim. */
export function leave(node: FactshiftSimulationNode, toward: Spot, gap = 0): Spot {
  const heart = { x: node.x ?? 0, y: node.y ?? 0 };
  if (lookOf(node) !== 'disc' && !getSpwashiNodeImageHref(node)) return edgeOf(heart, toward, paperOn(node), gap, worn.get(node));
  const length = Math.hypot(toward.x - heart.x, toward.y - heart.y);
  const at = length ? Math.min(1, ((node.r ?? 0) + gap) / length) : 0;
  return { x: heart.x + (toward.x - heart.x) * at, y: heart.y + (toward.y - heart.y) * at };
}
