import { getSpwashiState } from "./state";

export function getSpwashiNodeInputSurface() {
  return getSpwashiState().nodeInput;
}

export function assignSpwashiNodeInputSurface(bindings) {
  return Object.assign(getSpwashiNodeInputSurface(), bindings);
}

export function refreshSpwashiNodeInputs() {
  return getSpwashiNodeInputSurface().refresh();
}

export function readSpwashiNodeInputs() {
  return getSpwashiNodeInputSurface().read();
}
