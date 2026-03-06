import { getSpwashiSuperpower } from "../../../spwashi/parameters";

export function intent(searchParameters) {
  const superpower = getSpwashiSuperpower();
  if (searchParameters.has('intent')) {
    superpower.intent = parseInt(searchParameters.get('intent') || 1);
  }

  return ['intent', superpower.intent];
}
