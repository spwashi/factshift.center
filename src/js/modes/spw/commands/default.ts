import type {SpwSideEffects} from "../types";

export function runDefaultCommand(sideEffects: SpwSideEffects, text: string): void {
  sideEffects.valueStrings.push(text);
  sideEffects.liveStrings.push(text);
}
