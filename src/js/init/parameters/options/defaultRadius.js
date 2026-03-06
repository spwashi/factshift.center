import { getSpwashiNodeParameters } from "../../../spwashi/parameters";

export function defaultRadius(searchParameters) {
  const nodeParameters = getSpwashiNodeParameters();
  if (searchParameters.has('defaultRadius')) {
    nodeParameters.radiusMultiplier = +searchParameters.get('defaultRadius');
  }
  return ['defaultRadius', nodeParameters.radiusMultiplier];
}
