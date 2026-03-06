import { getSpwashiValues } from "../../../spwashi/parameters";

export function fx(searchParameters) {
  const values = getSpwashiValues();
  if (searchParameters.has('fx')) {
    values.fx = searchParameters.get('fx').split(',').map(n => +n);
  }
  return ['fx', values.fx];
}
