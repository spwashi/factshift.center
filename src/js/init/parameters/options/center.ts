import { getSpwashiForces, getSpwashiParameters } from "../../../spwashi/parameters";

export function center(searchParameters: URLSearchParams) {
  const parameters = getSpwashiParameters();
  const forces = getSpwashiForces();
  if (searchParameters.has('center')) {
    const [xValue, yValue] = (searchParameters.get('center') || '').split(',').map(Number);
    const x = xValue || 0;
    const y = yValue || x;
    parameters.startPos = {x, y};
    forces.centerPos = {x, y};
  } else {
    const width = parameters.width ?? window.innerWidth * 0.9;
    const height = parameters.height ?? window.innerHeight * 0.9;
    const x = width / 2;
    const y = height / 2;
    parameters.startPos = {x, y};
    forces.centerPos = {x, y};
  }

  return ['center', parameters.startPos];
}
