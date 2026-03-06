import { getSpwashiForces } from "../../../spwashi/parameters";

export const chargeHandler = {
  regex:   /^charge=(-?\d+)/,
  handler: (sideEffects, value) => {
    getSpwashiForces().charge = parseInt(value);
    sideEffects.physicsChange = true;
  }
};
