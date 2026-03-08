import {forEachNode} from "../../../simulation/nodes/data/operate";
import type {FactshiftSimulationNode} from "../../../../ts/types/global";
import type {SpwSideEffects} from "../types";

export function runCollisionRadiusCommand(sideEffects: SpwSideEffects): void {
  const valueString = sideEffects.valueStrings[0] ?? '0';
  forEachNode((node: FactshiftSimulationNode) => {
    node.collisionRadius = parseInt(valueString, 10);
  });
  sideEffects.physicsChange = true;
}
