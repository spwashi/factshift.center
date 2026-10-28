import { getSpwashiForces } from "../../../spwashi/parameters";

export function centerStrength(searchParameters: URLSearchParams) {
  const forces = getSpwashiForces();
  if (searchParameters.has('centerStrength')) {
    forces.centerStrength = Number(searchParameters.get('centerStrength') || 0);
  }
  return ['centerStrength', forces.centerStrength];
}
