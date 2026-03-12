import type { LoopObject } from "./object";
import type { GameState } from "./state";

export interface LoopStatus extends LoopObject {
  counter: number
}

export function resolveStatus(object: LoopObject, currentState: GameState): LoopStatus {
  return {
    ...object,
    counter: currentState.counterVariable,
  };
}
