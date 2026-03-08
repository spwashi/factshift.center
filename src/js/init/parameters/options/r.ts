import { getSpwashiValues } from "../../../spwashi/parameters";

export function r(searchParameters: URLSearchParams) {
  const values = getSpwashiValues();
  if (searchParameters.has('r')) {
    values.r = (searchParameters.get('r') || '').split(',').map(Number);
  }
  return ['r', values.r];
}
