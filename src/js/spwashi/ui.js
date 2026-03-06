import { getSpwashiState } from "./state";

export function getSpwashiUi() {
  return getSpwashiState().ui;
}

export function assignSpwashiUi(uiState) {
  return Object.assign(getSpwashiUi(), uiState);
}

export function getSpwashiKeystrokeOptions() {
  return getSpwashiUi().keystrokeOptions;
}

export function setSpwashiKeystrokeOptions(options) {
  getSpwashiUi().keystrokeOptions = options;
  return options;
}

export function getSpwashiKeystrokeRevealOrder() {
  return getSpwashiUi().keystrokeRevealOrder;
}

export function setSpwashiKeystrokeRevealOrder(revealOrder) {
  getSpwashiUi().keystrokeRevealOrder = revealOrder;
  return revealOrder;
}

export function isSpwashiMinimalismEnabled() {
  return !!getSpwashiUi().minimalism;
}

export function setSpwashiMinimalism(minimalism) {
  getSpwashiUi().minimalism = !!minimalism;
  return getSpwashiUi().minimalism;
}
