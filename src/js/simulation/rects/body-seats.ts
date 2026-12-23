import type { FactshiftRegion, FactshiftSimulationNode } from "../../../ts/types/global";

export interface BodySeat {
  node: FactshiftSimulationNode;
  x: number;
  y: number;
  width: number;
}

/** Keep the written place legible after a part has been pulled out of its body. */
export function displacedSeats(regions: FactshiftRegion[], nodes: ReadonlyMap<string, FactshiftSimulationNode>): BodySeat[] {
  const seats: BodySeat[] = [];
  for (const region of regions) {
    if (!region.fold?.members || region.fold.folded || region.outline || region.empty) continue;
    const { x, y, width, height } = region;
    const members = region.fold.members.map(id => nodes.get(id));
    for (const node of members) {
      if (!node?.anchor || !/:part\d+$/.test(String(node.id))) continue;
      const px = node.fx ?? node.x ?? node.anchor.x;
      const py = node.fy ?? node.y ?? node.anchor.y;
      if (px >= x && px <= x + width && py >= y && py <= y + height) continue;
      const at = node.anchor;
      // A page of type sets one row between its braces (modes/spw/line-typeset.ts), with less over and under it.
      if (at.y < y + (node.set ? 9 : 23) || at.y > y + height - (node.set ? 9 : 16)) continue;
      let room = Math.min(144, 2 * (Math.min(at.x - x, x + width - at.x) - 20));
      for (const other of members) {
        if (other === node || !other?.anchor || Math.abs(other.anchor.y - at.y) >= 28) continue;
        room = Math.min(room, Math.abs(other.anchor.x - at.x) - 6);
      }
      if (room >= 32) seats.push({ node, x: at.x, y: at.y, width: room });
    }
  }
  return seats;
}
