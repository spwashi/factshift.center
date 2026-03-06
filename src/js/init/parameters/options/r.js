import { getSpwashiValues } from "../../../spwashi/parameters";

export function r(searchParameters) {
  const values = getSpwashiValues();
  if (searchParameters.has('r')) {
    values.r = searchParameters.get('r').split(',').map(n => +n);
  }
  return ['r', values.r];
}
