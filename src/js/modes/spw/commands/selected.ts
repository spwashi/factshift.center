import {getSelectedNodes} from "../../../simulation/nodes/data/selectors/multiple";
import type {SpwSideEffects} from "../types";

export function runSelectedCommand(sideEffects: SpwSideEffects): void {
  const selected = getSelectedNodes().map(node => String(node.id ?? '')).join('\n');
  sideEffects.valueStrings.push(selected);
  sideEffects.nextDocumentMode = 'spw';
}
