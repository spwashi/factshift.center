import { getSpwashiForces } from "../../../spwashi/parameters";
import type { SpwHandler } from "../types";

export const alphaHandler: SpwHandler = {
  regex:   /^alpha=(-?\d*\.?\d+)/,
  handler: (sideEffects, value) => {
    getSpwashiForces().alpha = parseFloat(value);
    sideEffects.physicsChange = true;
  }
};

export const alphaDecayHandler: SpwHandler = {
  regex:   /^decay=(-?\d*\.?\d+)/,
  handler: (sideEffects, value) => {
    getSpwashiForces().alphaDecay = parseFloat(value);
    sideEffects.physicsChange = true;
  }
};

export const centerStrengthHandler: SpwHandler = {
  regex:   /^center=(-?\d*\.?\d+)/,
  handler: (sideEffects, value) => {
    getSpwashiForces().centerStrength = parseFloat(value);
    sideEffects.physicsChange = true;
  }
};
