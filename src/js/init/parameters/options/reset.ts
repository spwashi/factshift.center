export function reset(searchParameters: URLSearchParams) {
  if (searchParameters.has('reset')) {
    window.localStorage.clear();
  }
  return ['reset', false]
}