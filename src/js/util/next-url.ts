function copyQueryParam(
  params: URLSearchParams,
  nextParams: URLSearchParams,
  key: string,
): void {
  const value = params.get(key);
  if (value !== null) {
    nextParams.set(key, value);
  }
}

export function getNextUrlSearchParams(): URLSearchParams {
  const queryStr   = window.location.search.replace(/^\?/, '');
  const params     = new URLSearchParams(queryStr);
  const nextParams = new URLSearchParams();
  copyQueryParam(params, nextParams, 'spw');
  copyQueryParam(params, nextParams, 'title');
  copyQueryParam(params, nextParams, 'size');
  copyQueryParam(params, nextParams, 'superpower');
  return nextParams;
}
