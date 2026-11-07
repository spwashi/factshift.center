import { assignSpwashiState } from "../../../spwashi/interface";
import type {SpwHandler} from "../types";

// ! takes up a superpower only by its name (the ones a node answers,
// circle.ts); any other line that begins with ! is the action mark on a line of
// Spw, !garden[care]{seed}, and is held as one (spw-interpret.ts says which).
export const SUPERPOWERS = ['hyperlink', 'prune', 'alert', 'grow', 'shrink', 'colorindex', 'z', 'spin'] as const;

export const superpowerHandler: SpwHandler = {
  regex:   new RegExp(`^!(${SUPERPOWERS.join('|')})$`),
  handler: (sideEffects, value) => {
    assignSpwashiState({ superpower: {name: value, intent: 1} });
    sideEffects.physicsChange = true;
  }
};
