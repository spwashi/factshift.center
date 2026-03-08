import {pushNode} from "../../../simulation/nodes/data/operate";
import { getSpwashiParameters } from "../../../spwashi/parameters";
import type {FactshiftSimulationNode} from "../../../../ts/types/global";
import type {SpwHandler} from "../types";

export const urlHandler: SpwHandler = {
  regex:   /^https:\/\/(.+)/,
  handler: (sideEffects, value) => {
    const parameters = getSpwashiParameters();
    const node: FactshiftSimulationNode = {
      name:            value,
      url:             `https://${value}`,
      collisionRadius: 30,
      r:               20,
      charge:          -1000,
      fx:              (parameters.width ?? window.innerWidth) / 2,
    };
    pushNode(node);
    sideEffects.nodesAdded.push(node);
    sideEffects.valueStrings.push(`https://${value}`);
  }
};
