import { getSpwashiValues } from "../../../spwashi/parameters";

export function fy(searchParameters: URLSearchParams) {
  const values = getSpwashiValues();
  if (searchParameters.has('fy')) {
    values.fy = (searchParameters.get('fy') || '').split(',').map(Number);
  }
  return ['fy', values.fy];
}
