import {removeAllLinks} from "../../../simulation/edges/data/set";
import type {SpwSideEffects} from "../types";

export function runUnlinkCommand(sideEffects: SpwSideEffects): void {
  removeAllLinks();
  sideEffects.physicsChange = true;
}
