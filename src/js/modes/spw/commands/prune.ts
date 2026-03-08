import {filterNodes}      from "../../../simulation/nodes/data/set";
import {getSelectedNodes} from "../../../simulation/nodes/data/selectors/multiple";
import type {FactshiftSimulationNode} from "../../../../ts/types/global";
import type {SpwSideEffects} from "../types";

export function runPruneCommand(sideEffects: SpwSideEffects): void {
  sideEffects.nodesImpacted = getSelectedNodes();
  sideEffects.physicsChange = true;
  sideEffects.handleNode    = (node: FactshiftSimulationNode) => {
    console.log('prune', node);
    filterNodes((candidate: FactshiftSimulationNode) => candidate !== node);
  };
}
