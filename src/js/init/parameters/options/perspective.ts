import { getSpwashiParameters } from "../../../spwashi/parameters";

export function perspective(searchParameters: URLSearchParams) {
  const parameters = getSpwashiParameters();
  if (searchParameters.has('perspective')) {
    parameters.perspective = searchParameters.get('perspective') !== '0';
  }
  return ['perspective', parameters.perspective];
}
