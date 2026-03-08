import {forEachNode} from "../../../simulation/nodes/data/operate";
import type {FactshiftSimulationNode} from "../../../../ts/types/global";
import type {SpwHandler} from "../types";

export const collisionRadiusHandler: SpwHandler = {
  regex:   /^cr=(\d+)/,
  handler: (sideEffects, value) => {
    forEachNode((node: FactshiftSimulationNode) => {
      node.collisionRadius = parseInt(value, 10) * (node.r ?? 0);
    });
    sideEffects.physicsChange = true;
  }
};
