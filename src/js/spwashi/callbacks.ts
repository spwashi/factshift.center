import type { FactshiftCallbacks } from "../../ts/types/global";
import { getSpwashiState } from "./state";

const noop = (): void => {};

export function getSpwashiCallbacks(): FactshiftCallbacks {
  return getSpwashiState().callbacks;
}

export function assignSpwashiCallbacks(
  callbacks: Partial<FactshiftCallbacks>,
): FactshiftCallbacks {
  return Object.assign(getSpwashiCallbacks(), callbacks);
}

export function resetSpwashiArrowCallbacks(): FactshiftCallbacks {
  return assignSpwashiCallbacks({
    arrowUp: noop,
    arrowDown: noop,
    arrowLeft: noop,
    arrowRight: noop,
  });
}

export function acknowledgeSpwashiLonging(message: string): void {
  return getSpwashiCallbacks().acknowledgeLonging(message);
}

export function invokeSpwashiCallback(
  name: keyof FactshiftCallbacks,
  ...args: unknown[]
): unknown {
  const callback = getSpwashiCallbacks()[name];
  if (typeof callback !== "function") {
    return undefined;
  }

  return callback(...args);
}
