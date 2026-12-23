// How much of the canvas something takes, in the canvas's units, from the paper
// its nodes are drawn on and where they come to rest.
import { paperOn } from "./nodes/attr/paper";
import type { Box } from "../../ts/simulation/view/framing";
import type { FactshiftRegion, FactshiftSimulationNode } from "../../ts/types/global";

// A tab stands half out of its slip's corner, and a picked slip's ring round it.
const ROUND = 12;

export function extentOf(nodes: Iterable<FactshiftSimulationNode>, regions: Iterable<FactshiftRegion> = []): Box | null {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  const take = (x0: number, y0: number, x1: number, y1: number) => {
    left = Math.min(left, x0);
    top = Math.min(top, y0);
    right = Math.max(right, x1);
    bottom = Math.max(bottom, y1);
  };
  for (const region of regions) take(region.x, region.y, region.x + region.width, region.y + region.height);
  for (const node of nodes) {
    // A tab goes where its word goes.
    if (node.rides) continue;
    const x = node.fx ?? node.anchor?.x ?? node.x;
    const y = node.fy ?? node.anchor?.y ?? node.y;
    if (typeof x !== "number" || typeof y !== "number") continue;
    const paper = paperOn(node);
    take(x - paper.w / 2 - ROUND, y - paper.h / 2 - ROUND, x + paper.w / 2 + ROUND, y + paper.h / 2 + ROUND);
  }
  return right > left && bottom > top ? { x: left, y: top, width: right - left, height: bottom - top } : null;
}
