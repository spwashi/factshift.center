import { getSpwashiState } from "./state";

export function getSpwashiActions() {
  return getSpwashiState().actions;
}

export function assignSpwashiActions(actions) {
  return Object.assign(getSpwashiActions(), actions);
}

export function runSpwashiBoon(nodeTimeout, nodeCount) {
  return getSpwashiActions().boon(nodeTimeout, nodeCount);
}

export function runSpwashiBane(data) {
  return getSpwashiActions().bane(data);
}

export function runSpwashiBone() {
  return getSpwashiActions().bone();
}

export function runSpwashiBonk(nodes) {
  return getSpwashiActions().bonk(nodes);
}

export function runSpwashiHonk() {
  return getSpwashiActions().honk();
}
