import type { FactshiftStorageSurface } from "../../ts/types/global";
import { getSpwashiState } from "./state";

export function getSpwashiStorage(): FactshiftStorageSurface {
  return getSpwashiState().storage;
}

export function getSpwashiItem<T = unknown>(
  key: string,
  category: string | null = null,
): T | undefined {
  return getSpwashiStorage().getItem(key, category) as T | undefined;
}

export function setSpwashiItem(
  key: string,
  value: unknown,
  category: string | null = null,
): void {
  return getSpwashiStorage().setItem(key, value, category);
}

export function getSpwashiParameterKey(): string | undefined {
  return getSpwashiStorage().parameterKey;
}

export function setSpwashiParameterKey(parameterKey: string): string {
  getSpwashiStorage().parameterKey = parameterKey;
  return parameterKey;
}
