import { getSpwashiState } from "./state";

export function getSpwashiNavigation() {
  return getSpwashiState().navigation;
}

export function assignSpwashiNavigation(navigation) {
  return Object.assign(getSpwashiNavigation(), navigation);
}

export function getSpwashiMode() {
  return getSpwashiState().parameters.mode;
}

export function setSpwashiMode(mode) {
  getSpwashiState().parameters.mode = mode;
  return mode;
}

export function getSpwashiModeOrder() {
  return getSpwashiNavigation().modeOrder;
}

export function getSpwashiInitialMode() {
  return getSpwashiNavigation().initialMode;
}

export function setSpwashiInitialMode(mode) {
  getSpwashiNavigation().initialMode = mode;
  return mode;
}

export function notifySpwashiModeChange(mode, direct = false) {
  return getSpwashiNavigation().onModeChange(mode, direct);
}

export function notifySpwashiDataIndexChange(dataindex) {
  return getSpwashiNavigation().onDataIndexChange(dataindex);
}
