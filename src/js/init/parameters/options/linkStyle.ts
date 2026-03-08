import { getSpwashiLinkParameters } from "../../../spwashi/parameters";

export function linkStyle(searchParameters: URLSearchParams) {
  const linkParameters = getSpwashiLinkParameters();
  if (searchParameters.has('linkStyle')) {
    linkParameters.linkPrev = searchParameters.get('linkStyle') === 'prev';
  } else {
    linkParameters.linkPrev = 0;
  }
  return ['linkStyle', linkParameters.linkPrev];
}
