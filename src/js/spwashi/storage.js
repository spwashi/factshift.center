import { getSpwashiState } from "./state";

export function getSpwashiStorage() {
  return getSpwashiState().storage;
}

export function getSpwashiItem(key, category = null) {
  return getSpwashiStorage().getItem(key, category);
}

export function setSpwashiItem(key, value, category = null) {
  return getSpwashiStorage().setItem(key, value, category);
}

export function getSpwashiParameterKey() {
  return getSpwashiStorage().parameterKey;
}

export function setSpwashiParameterKey(parameterKey) {
  getSpwashiStorage().parameterKey = parameterKey;
  return parameterKey;
}
