import { getSpwashiSuperpower } from "../../../spwashi/parameters";

export function superpower(searchParameters) {
  const currentSuperpower = getSpwashiSuperpower();
  if (searchParameters.has('superpower')) {
    currentSuperpower.name = searchParameters.get('superpower');
  }
  return ['superpower', currentSuperpower.name];
}
