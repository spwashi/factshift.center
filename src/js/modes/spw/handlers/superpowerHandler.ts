import { assignSpwashiState } from "../../../spwashi/interface";
import type {SpwHandler} from "../types";

export const superpowerHandler: SpwHandler = {
  regex:   /^!(.+)/,
  handler: (sideEffects, value) => {
    assignSpwashiState({ superpower: {name: value, intent: 1} });
    sideEffects.physicsChange = true;
  }
};
