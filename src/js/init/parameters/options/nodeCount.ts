import { getSpwashiNodeParameters } from "../../../spwashi/parameters";

export function nodeQueue(searchParameters: URLSearchParams) {
  const nodeParameters = getSpwashiNodeParameters();
  if (searchParameters.has('nodeCount')) {
    nodeParameters.count = Number(searchParameters.get('nodeCount') || nodeParameters.count || 0);
  }
  return ['nodeCount', nodeParameters.count];
}
