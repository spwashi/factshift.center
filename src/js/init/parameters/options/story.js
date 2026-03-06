import { getSpwashiParameters } from "../../../spwashi/parameters";

export function story(searchParameters) {
    const parameters = getSpwashiParameters();
    if (searchParameters.has('story')) {
      parameters.initialStory = searchParameters.get('story');
    } else {
      parameters.initialStory = undefined;
    }
    return ['story', parameters.initialStory];
}
