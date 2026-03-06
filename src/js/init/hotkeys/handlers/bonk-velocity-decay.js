import { getSpwashiForces } from "../../../spwashi/parameters";
import { reinitSpwashi } from "../../../spwashi/simulation-state";

export function bonkVelocityDecay() {
  const forces = getSpwashiForces();
  forces.velocityDecay = forces.velocityDecay === 0.1 ? 0.9 : 0.1;
  reinitSpwashi();
}
