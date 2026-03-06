import type { FactshiftNodeInputSurface } from "../../ts/types/global";
import { getSpwashiState } from "./state";

export function getSpwashiNodeInputSurface(): FactshiftNodeInputSurface {
  return getSpwashiState().nodeInput;
}

export function assignSpwashiNodeInputSurface(
  bindings: Partial<FactshiftNodeInputSurface>,
): FactshiftNodeInputSurface {
  return Object.assign(getSpwashiNodeInputSurface(), bindings);
}

export function refreshSpwashiNodeInputs(): void {
  return getSpwashiNodeInputSurface().refresh();
}

export function readSpwashiNodeInputs(): ReturnType<FactshiftNodeInputSurface["read"]> {
  return getSpwashiNodeInputSurface().read();
}
