import { getSpwashiSuperpower } from "../../../spwashi/parameters";

export function intent(searchParameters: URLSearchParams) {
  const superpower = getSpwashiSuperpower();
  const intentValue = searchParameters.get('intent');
  if (intentValue !== null) {
    superpower.intent = parseInt(intentValue, 10);
  }

  return ['intent', superpower.intent];
}
