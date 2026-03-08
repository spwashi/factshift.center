import { getSpwashiValues } from "../../../spwashi/parameters";

export function fx(searchParameters: URLSearchParams) {
  const values = getSpwashiValues();
  if (searchParameters.has('fx')) {
    values.fx = (searchParameters.get('fx') || '').split(',').map(Number);
  }
  return ['fx', values.fx];
}
