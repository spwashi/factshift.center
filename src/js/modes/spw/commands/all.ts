import {mapNodes} from "../../../simulation/nodes/data/operate";
import type {FactshiftSimulationNode} from "../../../../ts/types/global";
import type {SpwSideEffects} from "../types";

export function runAllCommand(sideEffects: SpwSideEffects): void {
  const all = mapNodes((node: FactshiftSimulationNode) => String(node.id ?? '')).join('\n');
  sideEffects.valueStrings.push(all);
  sideEffects.nextDocumentMode = 'spw';
}
