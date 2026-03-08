export function display(searchParameters: URLSearchParams) {
  const displayValue = searchParameters.get('display');
  if (displayValue !== null) {
    document.body.dataset.displaymode = displayValue;
  }
  return ['display', document.body.dataset.displaymode];
}
