import { getSpwashiLinkParameters } from "../../../spwashi/parameters";

export function linkStrength(searchParameters: URLSearchParams) {
  const linkParameters = getSpwashiLinkParameters();
  if (searchParameters.has('linkStrength')) {
    linkParameters.strength = Number(
      searchParameters.get('linkStrength') || linkParameters.strength || 0,
    );
  }
  return ['linkStrength', linkParameters.strength];
}
