import { getSpwashiForces } from "../../../spwashi/parameters";

export function boundingBox(searchParameters: URLSearchParams) {
  const forces = getSpwashiForces();
  if (searchParameters.has('boundingBox')) {
    forces.boundingBox = searchParameters.get('boundingBox') === '1'
  }
  return ['boundingBox', forces.boundingBox]
}
