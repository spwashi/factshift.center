import { getSpwashiParameters } from "../../../spwashi/parameters";

export function width(searchParameters) {
  const parameters = getSpwashiParameters();
  if (searchParameters.has('width')) {
    parameters.width = +searchParameters.get('width');
  }
  return ['width', parameters.width];
}
