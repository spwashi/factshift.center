import { getSpwashiParameters } from "../../../spwashi/parameters";

export function size(searchParameters: URLSearchParams) {
  const parameters = getSpwashiParameters();
  if (searchParameters.has('size')) {
    const [widthValue, heightValue] = (searchParameters.get('size') || '').split(',').map(Number);
    parameters.width = widthValue;
    parameters.height = heightValue;
  }
  return ['size', [parameters.width, parameters.height]];
}
