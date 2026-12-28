import { assignSpwashiState } from "../../spwashi/interface";
import { setSpwashiParameterKey } from "../../spwashi/storage";
import {parameterList} from "./_";

/** Establish the page's storage key before anything reads or writes page-scoped storage. */
export function initParameterKey(searchParameters: URLSearchParams): string {
  const featuredIdentity = /\/identity\/([a-zA-Z\d]+)/.exec(window.location.href)?.[1]
    || searchParameters.get('identity')
    || undefined;
  assignSpwashiState({ featuredIdentity });
  return setSpwashiParameterKey(`spwashi.parameters#${featuredIdentity || ''}`);
}

export function loadParameters(searchParameters: URLSearchParams): void {
  initParameterKey(searchParameters);
  parameterList.forEach(fn => fn(searchParameters));
}
