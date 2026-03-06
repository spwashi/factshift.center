import { getSpwashiForces, getSpwashiParameters } from "../../../spwashi/parameters";

export function center(searchParameters) {
  const parameters = getSpwashiParameters();
  const forces = getSpwashiForces();
  if (searchParameters.has('center')) {
    let [x, y]                                 = (searchParameters.get('center').split(',').map(n => +n));
    y                                          = y || x;
    parameters.startPos                        = {x, y};
    forces.centerPos                           = {x, y};
  } else {
    let [x, y]                                 = [
      parameters.width,
      parameters.height,
    ].map(n => n / 2);
    parameters.startPos                        = {x, y};
    forces.centerPos                           = {x, y};

  }

  return ['center', parameters.startPos];
}
