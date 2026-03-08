import { getSpwashiForces } from "../../../spwashi/parameters";

export function alphaDecay(searchParameters: URLSearchParams) {
  const forces = getSpwashiForces();
  if (searchParameters.has('alphaDecay')) {
    forces.alphaDecay = Number(searchParameters.get('alphaDecay') || forces.alphaDecay || 0);
  }

  return ['alphaDecay', forces.alphaDecay];
}
