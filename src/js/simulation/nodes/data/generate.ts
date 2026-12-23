import {pushNode} from "./operate";
import { stageMarkNow, stageNow } from "../../../../ts/simulation/forces";
import { lineBox, nextOpenSeat } from "../../../../ts/simulation/stage-mark";
import { stageExtent } from "../../../../ts/simulation/node-extent";
import { ensureSpwashiInterface } from "../../../spwashi/interface";
import { getNodeCollection } from "../management/collection";
import {processNode} from "./process";
import {nextNodeName} from "./names";
import { getSpwashiNodeParameters, getSpwashiParameters } from "../../../spwashi/parameters";
import { reinitSpwashi } from "../../../spwashi/simulation-state";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

let lastSownAt = "";

/** Where the last batch was sown, in words. */
export const sownAt = (): string => lastSownAt;

const getSpwashiRegions = () => ensureSpwashiInterface().regions ?? [];

/**
 * Seat a batch of loose nodes on the hexagonal lattice around the active
 * stage mark. This is candidate placement with occupancy rejection, not a
 * packing solver: the search starts at the count of loose nodes, a mixed
 * batch does not share one pitch, and the last try is used even if it is
 * still crowded. Preferred scale does not change the pitch. Established
 * coordinates are not rewritten here; a later reheat can still move what
 * is not pinned.
 */
export function seatLooseNodes(nodes: FactshiftSimulationNode[]): string {
  const mark = stageMarkNow();
  const stage = stageNow();
  const right = stage.x + stage.width;
  const bottom = stage.y + stage.height;
  const box = lineBox(getSpwashiRegions());
  const present = getNodeCollection().filter(node => !nodes.includes(node) && node.x != null && node.y != null);
  const occupied = present.map(node => ({ x: node.x ?? 0, y: node.y ?? 0, r: stageExtent(node) }));
  let next = present.filter(node => !node.anchor && node.fx == null).length;
  nodes.forEach((node, index) => {
    const r = stageExtent(node);
    const margin = Math.max(36, r + 18);
    const padLine = r + 22;
    const spacing = Math.max(r * 2.45, 50);
    const onLine = (seat: { x: number; y: number }) =>
      Boolean(box && seat.x > box.left - padLine && seat.x < box.right + padLine && seat.y > box.top - padLine && seat.y < box.bottom + padLine);
    const offStage = (seat: { x: number; y: number }) =>
      seat.x < stage.x + margin || seat.x > right - margin || seat.y < stage.y + margin || seat.y > bottom - margin - 14;
    const seat = nextOpenSeat(next, mark, spacing, occupied, r, point => onLine(point) || offStage(point));
    next = seat.at + 1;
    node.x = Math.max(stage.x + margin, Math.min(right - margin, seat.x));
    node.y = Math.max(stage.y + margin, Math.min(bottom - margin - 14, seat.y));
    occupied.push({ x: node.x, y: node.y, r });
    // Not enumerable: it is for the moment it appears, and a saved node does not appear again.
    Object.defineProperty(node, "sown", { value: index, enumerable: false, writable: true, configurable: true });
  });
  lastSownAt = mark.name;
  return mark.name;
}

export function generateNodes(n?: number): FactshiftSimulationNode[] {
  const parameters = getSpwashiParameters();
  const nodeParameters = getSpwashiNodeParameters();
  const count = Math.max(0, n ?? nodeParameters.count ?? 0);
  const stamp = Date.now();
  const nodes = Array.from({ length: count }, (_, index) => ({
    // Its own id, so the selection a batch arrives in holds.
    id:       `generated-${stamp}-${index}`,
    // A site's own name for new nodes (boon.land's *), else the names word:
    // the identity below is a key, not a name to show.
    name:     parameters.defaultName || nextNodeName(),
    identity: `${Date.now()}-${index}-${Math.random()}`,
    text: {
      color: 'white'
    }
  }) satisfies FactshiftSimulationNode);
  const processedNodes = nodes.map((node, index) => processNode(node, index));
  seatLooseNodes(processedNodes);
  pushNode(...processedNodes);
  reinitSpwashi();
  return nodes;
}
