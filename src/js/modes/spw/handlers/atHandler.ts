import {getAllNodes} from "../../../simulation/nodes/data/selectors/multiple";
import type {SpwHandler} from "../types";

export const atHandler: SpwHandler = {
  regex:   /^@=(.+)/,
  handler: (sideEffects, value) => {
    const identities = value.split(',');
    identities.forEach(id => {
      const node = getAllNodes().find(node => node.id === id || node.identity === id);
      if (node) {
        sideEffects.nodesImpacted.push(node);
      }
    });
    sideEffects.physicsChange = true;
  }
};
