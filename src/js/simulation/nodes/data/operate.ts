import {
  forEachNodeCollection,
  mapNodeCollection,
} from "../management/collection";
import { pushNodes } from "../management/mutation";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

export function pushNode(...nodes: FactshiftSimulationNode[]): FactshiftSimulationNode[] {
  return pushNodes(...nodes);
}

export function mapNodes<T>(
  fn: (
    node: FactshiftSimulationNode,
    index: number,
    nodes: FactshiftSimulationNode[],
  ) => T,
): T[] {
  return mapNodeCollection(fn);
}

export function forEachNode(
  fn: (
    node: FactshiftSimulationNode,
    index: number,
    nodes: FactshiftSimulationNode[],
  ) => void,
): void {
  forEachNodeCollection(fn);
}
