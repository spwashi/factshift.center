import { getSpwashiForces } from "../../../spwashi/parameters";

export function velocityDecay(searchParameters: URLSearchParams) {
  const forces = getSpwashiForces();
  if (searchParameters.has('velocityDecay')) {
    forces.velocityDecay = Number(
      searchParameters.get('velocityDecay') || forces.velocityDecay || 0,
    );
  }
  return ['velocityDecay', forces.velocityDecay];
}
