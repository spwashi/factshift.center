import { getSpwashiNodeParameters } from "../../../spwashi/parameters";
import type {SpwHandler} from "../types";

export const nodeQueueHandler: SpwHandler = {
  regex:   /^nodeCount=(\d+)/,
  handler: (sideEffects, value) => {
    getSpwashiNodeParameters().count = parseInt(value, 10);
    sideEffects.physicsChange        = true;
  }
};
