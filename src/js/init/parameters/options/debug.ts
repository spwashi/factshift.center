import { getSpwashiParameters } from "../../../spwashi/parameters";

export function debug(searchParameters: URLSearchParams) {
  const parameters = getSpwashiParameters();
  if (searchParameters.has('debug')) {
    parameters.debug = true;
    document.body.dataset.debug     = 'debug'
  }
  return ['debug', parameters.debug];
}
