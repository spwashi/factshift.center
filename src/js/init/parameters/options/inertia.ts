import { getSpwashiForces } from "../../../spwashi/parameters";
import { isInertiaMode } from "../../../../ts/simulation/inertia";

/** ?inertia=role|rows|columns: which axis each node of the held line holds (inertia.ts). */
export function inertia(searchParameters: URLSearchParams) {
  const forces = getSpwashiForces();
  if (searchParameters.has('inertia')) {
    const asked = searchParameters.get('inertia');
    forces.inertia = isInertiaMode(asked) ? asked : 'off';
  }
  return ['inertia', forces.inertia];
}
