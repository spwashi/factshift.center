import type {
  FactshiftSessionState,
  FactshiftSessionSurface,
} from "../../ts/types/global";
import { getSpwashiState } from "./state";

function ensureNumericSessionValue(
  sessionState: FactshiftSessionState,
  key: string,
): number {
  const value = sessionState[key];
  if (typeof value === "number") {
    return value;
  }

  sessionState[key] = 0;
  return 0;
}

export function getSpwashiSession(): FactshiftSessionSurface {
  return getSpwashiState().session;
}

export function getSpwashiSessionState(): FactshiftSessionState {
  return getSpwashiSession().state;
}

export function getSpwashiSite(): string | undefined {
  return getSpwashiSession().site;
}

export function setSpwashiSite(site: string): string {
  getSpwashiSession().site = site;
  return site;
}

export function getSpwashiSessionCounter(key = "i"): number {
  return ensureNumericSessionValue(getSpwashiSessionState(), key);
}

export function stepSpwashiSessionCounter(key = "i"): number {
  const sessionState = getSpwashiSessionState();
  const value = ensureNumericSessionValue(sessionState, key);
  sessionState[key] = value + 1;
  return value;
}
