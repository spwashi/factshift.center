import { getSpwashiForces } from "../../../spwashi/parameters";
import type {SpwHandler} from "../types";

export const boxHandler: SpwHandler = {
  regex:   /^box=(-?\d+)/,
  handler: (sideEffects, value) => {
    getSpwashiForces().boundingBox = !!parseInt(value, 10);
    sideEffects.physicsChange      = true;
  }
};
