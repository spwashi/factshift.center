import { assignSpwashiState } from "../../spwashi/interface";
import {parameterList} from "./_";

export function loadParameters(searchParameters) {
  const featuredIdentity = /\/identity\/([a-zA-Z\d]+)/.exec(window.location.href)?.[1] || searchParameters.get('identity');
  assignSpwashiState({
    featuredIdentity,
    parameterKey: `spwashi.parameters#${featuredIdentity}`
  });
  parameterList.forEach(fn => fn(searchParameters));
}
