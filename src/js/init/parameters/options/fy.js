import { getSpwashiValues } from "../../../spwashi/parameters";

export function fy(searchParameters) {
  const values = getSpwashiValues();
  if (searchParameters.has('fy')) {
    values.fy = searchParameters.get('fy').split(',').map(n => +n);
  }
  return ['fy', values.fy];
}
