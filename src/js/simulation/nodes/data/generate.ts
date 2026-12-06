import {pushNode} from "./operate";
import { stageMarkNow } from "../../../../ts/simulation/forces";
import { lineBox, sunflowerSeat } from "../../../../ts/simulation/stage-mark";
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
 * Seat a batch of loose nodes around the active stage mark using Vogel's
 * phyllotaxis spiral, clearing both the held line's footprint and the frame
 * edges so newly added nodes never pile on top of each other or spill over
 * the outer stage border.
 */
export function seatLooseNodes(nodes: FactshiftSimulationNode[]): string {
  const parameters = getSpwashiParameters();
  const mark = stageMarkNow();
  const { width = window.innerWidth * 0.9, height = window.innerHeight * 0.9 } = parameters;
  const box = lineBox(getSpwashiRegions());
  const existingLoose = getNodeCollection().filter(node => !node.anchor && node.fx == null && !nodes.includes(node)).length;
  let next = existingLoose;
  nodes.forEach((node, index) => {
    const r = node.r ?? 20;
    const margin = Math.max(36, r + 18);
    const padLine = r + 22;
    const spacing = Math.max(r * 2.45, 50);
    const onLine = (seat: { x: number; y: number }) =>
      Boolean(box && seat.x > box.left - padLine && seat.x < box.right + padLine && seat.y > box.top - padLine && seat.y < box.bottom + padLine);
    const offStage = (seat: { x: number; y: number }) =>
      seat.x < margin || seat.x > width - margin || seat.y < margin || seat.y > height - margin - 14;
    let seat = sunflowerSeat(next, mark, spacing);
    for (let tries = 0; tries < 400 && (onLine(seat) || offStage(seat)); tries += 1) {
      next += 1;
      seat = sunflowerSeat(next, mark, spacing);
    }
    next += 1;
    node.x = Math.max(margin, Math.min(width - margin, seat.x));
    node.y = Math.max(margin, Math.min(height - margin - 14, seat.y));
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
