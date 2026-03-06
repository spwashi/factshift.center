import type { FactshiftNavigationSurface } from "../../ts/types/global";
import { getSpwashiState } from "./state";

export function getSpwashiNavigation(): FactshiftNavigationSurface {
  return getSpwashiState().navigation;
}

export function assignSpwashiNavigation(
  navigation: Partial<FactshiftNavigationSurface>,
): FactshiftNavigationSurface {
  return Object.assign(getSpwashiNavigation(), navigation);
}

export function getSpwashiMode(): string | null | undefined {
  return getSpwashiState().parameters.mode;
}

export function setSpwashiMode(mode: string | null): string | null {
  getSpwashiState().parameters.mode = mode;
  return mode;
}

export function getSpwashiModeOrder(): string[] {
  return getSpwashiNavigation().modeOrder;
}

export function getSpwashiInitialMode(): string | null {
  return getSpwashiNavigation().initialMode;
}

export function setSpwashiInitialMode(mode: string | null): string | null {
  getSpwashiNavigation().initialMode = mode;
  return mode;
}

export function notifySpwashiModeChange(
  mode?: string | null,
  direct = false,
): void {
  return getSpwashiNavigation().onModeChange(mode, direct);
}

export function notifySpwashiDataIndexChange(dataindex: unknown): void {
  return getSpwashiNavigation().onDataIndexChange(dataindex);
}
