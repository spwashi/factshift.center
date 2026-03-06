import { getSpwashiForces } from "../../../spwashi/parameters";

export function alphaDecay(searchParameters) {
  const forces = getSpwashiForces();
  if (searchParameters.has('alphaDecay')) {
    forces.alphaDecay = +searchParameters.get('alphaDecay');
  }

  return ['alphaDecay', forces.alphaDecay];
}
