import { getSpwashiTextValues } from "../../../spwashi/parameters";

export function fontSize(searchParameters) {
  const textValues = getSpwashiTextValues();
  if (searchParameters.has('fontSize')) {
    textValues.fontSize = searchParameters.get('fontSize').split(',').map(n => +n);
  }
  return ['fontSize', textValues.fontSize];
}
