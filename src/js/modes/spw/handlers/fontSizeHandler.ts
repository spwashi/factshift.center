import {getAllNodes} from "../../../simulation/nodes/data/selectors/multiple";
import type {SpwHandler} from "../types";

export const fontSizeHandler: SpwHandler = {
  regex:   /^fontSize=(\d+)/,
  handler: (sideEffects, value) => {
    const choice = parseInt(value, 10);
    const nodes  = getAllNodes();
    nodes.forEach(node => {
      node.text ??= {};
      node.text.fontSize = choice;
    });
    sideEffects.physicsChange = true;
  }
};
