import { getSpwashiState } from "./state";

export function getSpwashiItem(key, category = null) {
  return getSpwashiState().getItem(key, category);
}

export function setSpwashiItem(key, value, category = null) {
  return getSpwashiState().setItem(key, value, category);
}
