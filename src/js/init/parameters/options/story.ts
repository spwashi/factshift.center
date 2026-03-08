import { getSpwashiParameters } from "../../../spwashi/parameters";

export function story(searchParameters: URLSearchParams) {
  const parameters = getSpwashiParameters();
  const storyValue = searchParameters.get('story');
  if (storyValue !== null) {
    parameters.initialStory = storyValue;
  } else {
    parameters.initialStory = undefined;
  }
  return ['story', parameters.initialStory];
}
