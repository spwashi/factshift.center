import { getSpwashiForces } from "../../../spwashi/parameters";
import type {SpwHandler} from "../types";

export const chargeHandler: SpwHandler = {
  regex:   /^charge=(-?\d+)/,
  handler: (sideEffects, value) => {
    getSpwashiForces().charge = parseInt(value, 10);
    sideEffects.physicsChange = true;
  }
};
