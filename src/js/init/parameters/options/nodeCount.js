import { getSpwashiNodeParameters } from "../../../spwashi/parameters";

export function nodeQueue(searchParameters) {
  const nodeParameters = getSpwashiNodeParameters();
  if (searchParameters.has('nodeCount')) {
    nodeParameters.count = +searchParameters.get('nodeCount');
  }
  return ['nodeCount', nodeParameters.count]
}
