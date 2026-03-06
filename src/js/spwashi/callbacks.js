import { getSpwashiState } from "./state";

const noop = () => {};

export function getSpwashiCallbacks() {
  return getSpwashiState().callbacks;
}

export function assignSpwashiCallbacks(callbacks) {
  return Object.assign(getSpwashiCallbacks(), callbacks);
}

export function resetSpwashiArrowCallbacks() {
  return assignSpwashiCallbacks({
    arrowUp: noop,
    arrowDown: noop,
    arrowLeft: noop,
    arrowRight: noop,
  });
}

export function acknowledgeSpwashiLonging(message) {
  return getSpwashiCallbacks().acknowledgeLonging(message);
}

export function invokeSpwashiCallback(name, ...args) {
  return getSpwashiCallbacks()[name]?.(...args);
}
