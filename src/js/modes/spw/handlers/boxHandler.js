import { getSpwashiForces } from "../../../spwashi/parameters";

export const boxHandler = {
  regex:   /^box=(-?\d+)/,
  handler: (sideEffects, value) => {
    getSpwashiForces().boundingBox = !!parseInt(value);
    sideEffects.physicsChange      = true;
  }
};
