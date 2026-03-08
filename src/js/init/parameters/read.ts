import { assignSpwashiState } from "../../spwashi/interface";
import { setSpwashiParameterKey } from "../../spwashi/storage";
import {parameterList} from "./_";

export function loadParameters(searchParameters: URLSearchParams): void {
  const featuredIdentity = /\/identity\/([a-zA-Z\d]+)/.exec(window.location.href)?.[1]
    || searchParameters.get('identity')
    || undefined;
  assignSpwashiState({ featuredIdentity });
  setSpwashiParameterKey(`spwashi.parameters#${featuredIdentity || ''}`);
  parameterList.forEach(fn => fn(searchParameters));
}
