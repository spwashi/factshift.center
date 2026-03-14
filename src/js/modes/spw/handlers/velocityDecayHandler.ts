import { getSpwashiForces } from "../../../spwashi/parameters";
import type {SpwHandler} from "../types";

export const velocityDecayHandler: SpwHandler = {
  regex:   /^(?:vd|velocityDecay)=(-?\d*\.?\d+)/,
  handler: (sideEffects, value) => {
    getSpwashiForces().velocityDecay = parseFloat(value);
    sideEffects.physicsChange        = true;
  }
};
