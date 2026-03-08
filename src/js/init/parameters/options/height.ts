import { getSpwashiParameters } from "../../../spwashi/parameters";

export function height(searchParameters: URLSearchParams) {
  const parameters = getSpwashiParameters();
  if (searchParameters.has('height')) {
    parameters.height = Number(searchParameters.get('height') || parameters.height || 0);
  }
  return ['height', parameters.height];
}
