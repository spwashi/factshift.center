import { getSpwashiParameters } from "../../../spwashi/parameters";

export function zoom(searchParameters) {
  const parameters = getSpwashiParameters();
  if (searchParameters.has('zoom')) {
    parameters.canzoom = !!(+searchParameters.get('zoom'));
  } else {
    parameters.canzoom = true;
  }
  return ['zoom', parameters.canzoom];
}
