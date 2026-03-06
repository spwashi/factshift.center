import { getSpwashiForces } from "../../../spwashi/parameters";

export const velocityDecayHandler = {
  regex:   /^vd=(-?\d*\.?\d+)/,
  handler: (sideEffects, value) => {
    getSpwashiForces().velocityDecay = parseFloat(value);
    sideEffects.physicsChange        = true;
  }
};
