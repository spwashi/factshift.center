import { getSpwashiForces } from "../../../spwashi/parameters";

export function alpha(searchParameters: URLSearchParams) {
  const forces = getSpwashiForces();
  if (searchParameters.has('alpha')) {
    forces.alpha = Number(searchParameters.get('alpha') || forces.alpha || 0);
  }
  return ['alpha', forces.alpha];
}
