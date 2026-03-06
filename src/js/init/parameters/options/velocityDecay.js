import { getSpwashiForces } from "../../../spwashi/parameters";

export function velocityDecay(searchParameters) {
  const forces = getSpwashiForces();
  if (searchParameters.has('velocityDecay')) {
    forces.velocityDecay = +searchParameters.get('velocityDecay');
  }
  return ['velocityDecay', forces.velocityDecay];
}
