import { getSpwashiParameters } from "../../../spwashi/parameters";

export function width(searchParameters: URLSearchParams) {
  const parameters = getSpwashiParameters();
  if (searchParameters.has('width')) {
    parameters.width = Number(searchParameters.get('width') || parameters.width || 0);
  }
  return ['width', parameters.width];
}
