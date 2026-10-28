import { getSpwashiForces } from "../../../spwashi/parameters";
import { reinitSpwashi } from "../../../spwashi/simulation-state";

const DECAY_STEPS = [0.1, 0.2, 0.4, 0.6, 0.8, 0.95];

/** The step a bonk moves velocity decay to, wrapping around. */
export function nextVelocityDecay(current = getSpwashiForces().velocityDecay ?? 0.4): number {
  const idx = DECAY_STEPS.findIndex(s => s > current + 0.01);
  return idx === -1 ? DECAY_STEPS[0] : DECAY_STEPS[idx];
}

export function bonkVelocityDecay() {
  const forces = getSpwashiForces();
  const current = forces.velocityDecay ?? 0.4;

  forces.velocityDecay = nextVelocityDecay(current);

  reinitSpwashi();
}
