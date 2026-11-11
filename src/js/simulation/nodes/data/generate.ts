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
  // Sown, not dropped: each takes the next free seat of the head around where
  // the stage's loose nodes rest, counting what is already out there, so none
  // land on one point or on the held line, however many are sown.
  const mark = stageMarkNow();
  const { width = window.innerWidth, height = window.innerHeight } = parameters;
  const box = lineBox(getSpwashiRegions());
  const onLine = (seat: { x: number; y: number }) => Boolean(box && seat.x > box.left - 12 && seat.x < box.right + 12 && seat.y > box.top - 12 && seat.y < box.bottom + 12);
  const offStage = (seat: { x: number; y: number }) => seat.x < 30 || seat.x > width - 30 || seat.y < 30 || seat.y > height - 30;
  let next = getNodeCollection().filter(node => !node.anchor && node.fx == null).length;
  processedNodes.forEach((node, index) => {
    const spacing = (node.r ?? 20) * 1.15;
    let seat = sunflowerSeat(next, mark, spacing);
    for (let tries = 0; tries < 400 && (onLine(seat) || offStage(seat)); tries += 1) {
      next += 1;
      seat = sunflowerSeat(next, mark, spacing);
    }
    next += 1;
    node.x = Math.max(30, Math.min(width - 30, seat.x));
    node.y = Math.max(30, Math.min(height - 30, seat.y));
    // Not enumerable: it is for the moment it appears, and a saved node does not appear again.
    Object.defineProperty(node, "sown", { value: index, enumerable: false, writable: true, configurable: true });
  });
  lastSownAt = mark.name;
  pushNode(...processedNodes);
  reinitSpwashi();
  return nodes;
}
