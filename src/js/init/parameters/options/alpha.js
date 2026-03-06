import { getSpwashiForces } from "../../../spwashi/parameters";

export function alpha(searchParameters) {
  const forces = getSpwashiForces();
  if (searchParameters.has('alpha')) {
    forces.alpha = +searchParameters.get('alpha');
  }
  return ['alpha', forces.alpha]
}
