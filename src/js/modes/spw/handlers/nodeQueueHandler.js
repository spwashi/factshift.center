import { getSpwashiNodeParameters } from "../../../spwashi/parameters";

export const nodeQueueHandler = {
  regex:   /^nodeCount=(\d+)/,
  handler: (sideEffects, value) => {
    getSpwashiNodeParameters().count = parseInt(value);
    sideEffects.physicsChange        = true;
  }
};
