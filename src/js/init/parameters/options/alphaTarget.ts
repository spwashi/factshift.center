import { getSpwashiForces } from "../../../spwashi/parameters";

export function alphaTarget(searchParameters: URLSearchParams) {
  const forces = getSpwashiForces();
  if (searchParameters.has('alphaTarget')) {
    forces.alphaTarget = Number(searchParameters.get('alphaTarget') || forces.alphaTarget || 0);
  }
  return ['alphaTarget', forces.alphaTarget];
}
