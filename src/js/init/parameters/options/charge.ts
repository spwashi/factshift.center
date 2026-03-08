import { getSpwashiForces } from "../../../spwashi/parameters";

export function charge(searchParameters: URLSearchParams) {
  const forces = getSpwashiForces();
  if (searchParameters.has('charge')) {
    forces.charge = Number(searchParameters.get('charge') || forces.charge || 0);
  }
  return ['charge', forces.charge];
}
