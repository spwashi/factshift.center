import {initializeForces} from "../../../simulation/forces";
import type {SpwSideEffects} from "../types";

export function runForcesCommand(sideEffects: SpwSideEffects): void {
  initializeForces();
  sideEffects.physicsChange = true;
}
