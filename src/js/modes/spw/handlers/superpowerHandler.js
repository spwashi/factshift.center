import { assignSpwashiState } from "../../../spwashi/interface";

export const superpowerHandler = {
  regex:   /^!(.+)/,
  handler: (sideEffects, value) => {
    assignSpwashiState({ superpower: {name: value, intent: 1} });
    sideEffects.physicsChange = true;
  }
};
