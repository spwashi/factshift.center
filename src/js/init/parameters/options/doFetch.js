import { ensureSpwashiInterface } from "../../../spwashi/interface";

export function doFetch(searchParameters) {
  const spwashi = ensureSpwashiInterface();
  if (searchParameters.has('doFetch')) {
    spwashi.doFetchNodes = searchParameters.get('dofetch') === '1'
  }
  return ['doFetch', spwashi.doFetchNodes];
}
