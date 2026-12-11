// A selection grows by what holds its nodes: the ties a hand drew
// (neighbors), and the regions the canvas draws around them (region). Region
// goes one grain wider each press: a part, then its { } body, then the reading
// around it, then the whole canvas. A node is in a region where it stands, so
// a node arranged out of its body is no longer in it. A region adds what it
// holds, not the braces drawn at its edges: those marks go with their body,
// and a figure laid from the selection should not set a brace among the parts.
import type { FactshiftRegion, FactshiftSimulationNode } from "../../ts/types/global";
import { getSpwashiState } from "../spwashi/state";
import { getAllLinks } from "./edges/data/select";
import { getAllNodes } from "./nodes/data/selectors/multiple";

const idOf = (end: unknown) => (end && typeof end === "object" ? (end as FactshiftSimulationNode).id : end);

/** The nodes, then every node one tie away from them, in canvas order. */
export function withNeighbors(nodes: FactshiftSimulationNode[]): FactshiftSimulationNode[] {
  const ids = new Set(nodes.map(node => node.id));
  const reached = new Set<unknown>();
  for (const link of getAllLinks()) {
    const source = idOf(link.source);
    const target = idOf(link.target);
    if (ids.has(source as string) && target != null) reached.add(target);
    if (ids.has(target as string) && source != null) reached.add(source);
  }
  const chosen = new Set(nodes);
  return [...nodes, ...getAllNodes().filter(node => !chosen.has(node) && reached.has(node.id))];
}

/** A brace drawn as a mark of its body (line-anatomy.ts bracePair), not a thing the body holds. */
const isMark = (node: FactshiftSimulationNode) => Boolean(node.particle);

const holds = (region: FactshiftRegion, node: FactshiftSimulationNode) => {
  const x = node.x ?? 0;
  const y = node.y ?? 0;
  return x >= region.x && x <= region.x + region.width && y >= region.y && y <= region.y + region.height;
};

/** What a region is called on the canvas: its title, else the slot its id names ("concept", "reading"). */
export function regionName(region: FactshiftRegion): string {
  const title = region.title?.trim();
  if (title) return title;
  const slot = String(region.id).split(":").pop()?.replace(/-region$/, "");
  return slot ? `the ${slot}` : "a region";
}

/**
 * The next region out: the smallest drawn region that holds every chosen node
 * and something more, with what it holds; past the last, the whole canvas.
 * Nothing when every node but the brace marks is already chosen.
 */
export function widerRegion(nodes: FactshiftSimulationNode[]): { name: string; nodes: FactshiftSimulationNode[] } | null {
  if (!nodes.length) return null;
  const all = getAllNodes();
  const chosen = new Set(nodes);
  const around = (getSpwashiState().regions ?? [])
    .filter(region => !region.empty && region.width > 0 && region.height > 0 && nodes.every(node => holds(region, node)))
    .sort((a, b) => a.width * a.height - b.width * b.height);
  for (const region of around) {
    const more = all.filter(node => !chosen.has(node) && !isMark(node) && holds(region, node));
    if (more.length) return { name: regionName(region), nodes: [...nodes, ...more] };
  }
  const rest = all.filter(node => !chosen.has(node) && !isMark(node));
  return rest.length ? { name: "the whole canvas", nodes: [...nodes, ...rest] } : null;
}
