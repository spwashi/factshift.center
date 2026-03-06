import { getSpwashiForces } from "../../../spwashi/parameters";
import { getSpwashiState } from "../../../spwashi/state";

export function bonkVelocityDecay() {
  const forces = getSpwashiForces();
  const spwashi = getSpwashiState();
  forces.velocityDecay = forces.velocityDecay === 0.1 ? 0.9 : 0.1;
  spwashi.reinit();
}
