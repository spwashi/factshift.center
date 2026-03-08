import { getSpwashiValues } from "../../../spwashi/parameters";

export function fontSize(searchParameters: URLSearchParams) {
  const values = getSpwashiValues();
  values.text ??= {};
  if (searchParameters.has('fontSize')) {
    values.text.fontSize = (searchParameters.get('fontSize') || '').split(',').map(Number);
  }
  return ['fontSize', values.text.fontSize];
}
