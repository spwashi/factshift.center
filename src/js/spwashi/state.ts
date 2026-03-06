import type { FactshiftAppState } from "../../ts/types/global";
import { ensureSpwashiInterface } from "./interface";

export function getSpwashiState(): FactshiftAppState {
  return ensureSpwashiInterface() as FactshiftAppState;
}

export function assignSpwashiState(
  state: Partial<FactshiftAppState>,
): FactshiftAppState {
  return Object.assign(getSpwashiState(), state);
}
