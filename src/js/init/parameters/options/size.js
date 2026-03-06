import { getSpwashiParameters } from "../../../spwashi/parameters";

export function size(searchParameters) {
  const parameters = getSpwashiParameters();
  if (searchParameters.has('size')) {
    parameters.width  = +searchParameters.get('size').split(',')[0];
    parameters.height = +searchParameters.get('size').split(',')[1];
  }
  return ['size', [parameters.width, parameters.height]]
}
