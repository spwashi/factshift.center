import { getSpwashiForces } from "../../../spwashi/parameters";

export function alphaTarget(searchParameters) {
  const forces = getSpwashiForces();
  if (searchParameters.has('alphaTarget')) {
    forces.alphaTarget = +searchParameters.get('alphaTarget');
  }
  return ['alphaTarget', forces.alphaTarget];
}
