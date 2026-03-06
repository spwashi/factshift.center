import { getSpwashiLinkParameters } from "../../../spwashi/parameters";

export function linkStrength(searchParameters) {
  const linkParameters = getSpwashiLinkParameters();
  if (searchParameters.has('linkStrength')) {
    linkParameters.strength = +searchParameters.get('linkStrength');
  }
  return ['linkStrength', linkParameters.strength];
}
