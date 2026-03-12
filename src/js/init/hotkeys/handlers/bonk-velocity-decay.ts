import { getSpwashiForces } from "../../../spwashi/parameters";
import { reinitSpwashi } from "../../../spwashi/simulation-state";

const DECAY_STEPS = [0.1, 0.2, 0.4, 0.6, 0.8, 0.95];

export function bonkVelocityDecay() {
  const forces = getSpwashiForces();
  const current = forces.velocityDecay ?? 0.4;

  // find next step up, wrapping around
  const idx = DECAY_STEPS.findIndex(s => s > current + 0.01);
  forces.velocityDecay = idx === -1 ? DECAY_STEPS[0] : DECAY_STEPS[idx];

  reinitSpwashi();
}
