import {getAllNodes} from "../../../simulation/nodes/data/selectors/multiple";
import type {FactshiftSimulationNode} from "../../../../ts/types/global";
import type {SpwSideEffects} from "../types";

export function runSortCommand(_sideEffects: SpwSideEffects): void {
  getAllNodes().sort((a: FactshiftSimulationNode, b: FactshiftSimulationNode) =>
    (a.name ?? '').localeCompare(b.name ?? ''),
  );
}
