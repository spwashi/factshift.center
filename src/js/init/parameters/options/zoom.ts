import { getSpwashiParameters } from "../../../spwashi/parameters";

export function zoom(searchParameters: URLSearchParams) {
  const parameters = getSpwashiParameters();
  if (searchParameters.has('zoom')) {
    parameters.canzoom = !!Number(searchParameters.get('zoom') || '0');
  } else {
    parameters.canzoom = true;
  }
  return ['zoom', parameters.canzoom];
}
