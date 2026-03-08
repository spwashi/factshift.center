import {forEachNode} from "../../../simulation/nodes/data/operate";
import type {FactshiftSimulationNode} from "../../../../ts/types/global";
import type {SpwSideEffects} from "../types";

export function runScatterCommand(sideEffects: SpwSideEffects): void {
  forEachNode((node: FactshiftSimulationNode) => {
    node.x = Math.random() * 1000;
    node.y = Math.random() * 1000;
  });
  sideEffects.physicsChange = true;
}
