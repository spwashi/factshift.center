import type { FactshiftSimulationNode } from '../types/global'

/** How far a word in a seat follows what draws it along its line, next to one that is loose: rows keep their shape. */
export const ALONG = 0.5

/**
 * Nodes with an anchor are drawn back toward it each tick, wherever they are.
 * Regions pull only what is already inside them; an anchor is how a part finds
 * its slot's place on the page and keeps the shape a line gave it. A seat in a
 * line holds a word to its row more firmly than along it (rise).
 */
export function anchorForce(nodes: FactshiftSimulationNode[], alpha: number): void {
  for (const node of nodes) {
    const anchor = node.anchor
    if (!anchor || node.fx != null || node.flight) continue
    node.vx = (node.vx ?? 0) + (anchor.x - (node.x ?? 0)) * anchor.strength * alpha
    node.vy = (node.vy ?? 0) + (anchor.y - (node.y ?? 0)) * (anchor.rise ?? anchor.strength) * alpha
  }
}
