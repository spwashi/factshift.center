import { getSpwashiForces } from "../../../spwashi/parameters";

export function charge(searchParameters) {
  const forces = getSpwashiForces();
  if (searchParameters.has('charge')) {
    forces.charge = +searchParameters.get('charge');
  }
  return ['charge', forces.charge];
}
