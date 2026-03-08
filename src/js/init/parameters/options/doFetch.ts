import { ensureSpwashiInterface } from "../../../spwashi/interface";

export function doFetch(searchParameters: URLSearchParams) {
  const spwashi = ensureSpwashiInterface();
  const doFetchValue = searchParameters.get('doFetch');
  if (doFetchValue !== null) {
    spwashi.doFetchNodes = doFetchValue === '1';
  }
  return ['doFetch', spwashi.doFetchNodes];
}
