import { getSpwashiForces } from "../../../spwashi/parameters";

// ?linkPull=2: every relation's link pull, doubled (physics-params.ts).
export function linkPull(searchParameters: URLSearchParams) {
  const forces = getSpwashiForces();
  if (searchParameters.has('linkPull')) {
    forces.linkScale = Number(searchParameters.get('linkPull') || 1);
  }
  return ['linkPull', forces.linkScale ?? 1];
}
