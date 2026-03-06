import type { FactshiftSimulationNode } from "../../../../ts/types/global";
import { ensureSpwashiInterface } from "../../../spwashi/interface";

export function getNodeCollection(): FactshiftSimulationNode[] {
  const spwashi = ensureSpwashiInterface();
  spwashi.nodes ??= [];
  return spwashi.nodes;
}

export function setNodeCollection(nodes: FactshiftSimulationNode[]): FactshiftSimulationNode[] {
  ensureSpwashiInterface().nodes = nodes;
  return nodes;
}

export function mapNodeCollection<T>(
  fn: (
    node: FactshiftSimulationNode,
    index: number,
    nodes: FactshiftSimulationNode[],
  ) => T,
): T[] {
  return getNodeCollection().map(fn);
}

export function forEachNodeCollection(
  fn: (
    node: FactshiftSimulationNode,
    index: number,
    nodes: FactshiftSimulationNode[],
  ) => void,
): void {
  getNodeCollection().forEach(fn);
}
