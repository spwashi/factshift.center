import { getSpwashiParameters } from "../../../spwashi/parameters";

export function height(searchParameters) {
  const parameters = getSpwashiParameters();
  if (searchParameters.has('height')) {
    parameters.height = +searchParameters.get('height');
  }
  return ['height', parameters.height];
}
