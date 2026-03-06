import {pushNode} from "../../../simulation/nodes/data/operate";
import { getSpwashiParameters } from "../../../spwashi/parameters";

export const urlHandler = {
  regex:   /^https:\/\/(.+)/,
  handler: (sideEffects, value) => {
    const parameters = getSpwashiParameters();
    const node = {
      name:            value,
      url:             `https://${value}`,
      collisionRadius: 30,
      r:               20,
      charge:          -1000,
      fx:              parameters.width / 2,
    };
    pushNode(node);
    sideEffects.nodesAdded.push(node);
    sideEffects.valueStrings.push(node.url);
  }
};
