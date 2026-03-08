import {forEachNode} from "../../../simulation/nodes/data/operate";
import type {FactshiftSimulationNode} from "../../../../ts/types/global";
import type {SpwHandler} from "../types";

export const radiusHandler: SpwHandler = {
  regex:   /^r=(\d+)/,
  handler: (sideEffects, value) => {
    forEachNode((node: FactshiftSimulationNode) => {
      // if (node.kind === '__boon') return ;
      node.r  = parseInt(value, 10);
      node._r = node.r;
    });
    sideEffects.physicsChange = true;
  }
};
