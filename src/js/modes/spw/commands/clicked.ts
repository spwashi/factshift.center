import type {FactshiftSimulationNode} from "../../../../ts/types/global";
import type {SpwSideEffects} from "../types";

export let CLICKED_NODES: FactshiftSimulationNode[] = [];

export function runClickedCommand(sideEffects: SpwSideEffects): void {
  const clicked = CLICKED_NODES.map(node => String(node.id ?? '')).join('\n');
  sideEffects.nextDocumentMode = 'spw';
  sideEffects.valueStrings.push(clicked);
  CLICKED_NODES = [];
}
