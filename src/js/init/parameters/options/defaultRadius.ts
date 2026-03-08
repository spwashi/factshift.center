import { getSpwashiNodeParameters } from "../../../spwashi/parameters";

export function defaultRadius(searchParameters: URLSearchParams) {
  const nodeParameters = getSpwashiNodeParameters();
  if (searchParameters.has('defaultRadius')) {
    nodeParameters.radiusMultiplier = Number(
      searchParameters.get('defaultRadius') || nodeParameters.radiusMultiplier || 0,
    );
  }
  return ['defaultRadius', nodeParameters.radiusMultiplier];
}
