import { getSpwashiSuperpower } from "../../../spwashi/parameters";

export function superpower(searchParameters: URLSearchParams) {
  const currentSuperpower = getSpwashiSuperpower();
  const superpowerValue = searchParameters.get('superpower');
  if (superpowerValue !== null) {
    currentSuperpower.name = superpowerValue;
  }
  return ['superpower', currentSuperpower.name];
}
