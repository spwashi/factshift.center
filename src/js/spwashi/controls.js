import { getSpwashiState } from "./state";
import { isSpwashiMinimalismEnabled as getSpwashiMinimalismEnabled } from "./ui";

export function getSpwashiSimulation() {
  const simulation = getSpwashiState().simulation;
  if (!simulation) {
    throw new Error('window.spwashi.simulation is not initialized');
  }
  return simulation;
}

export function reinitSpwashi() {
  return getSpwashiState().reinit();
}

export function tickSpwashi() {
  return getSpwashiState().tick?.();
}

export function clearCachedSpwashiNodes() {
  return getSpwashiState().clearCachedNodes?.();
}

export function getSpwashiNode(id, colorindex) {
  return getSpwashiState().getNode?.(id, colorindex);
}

export function getSpwashiNodeImageHref(node) {
  return getSpwashiState().getNodeImageHref?.(node);
}

export function getSpwashiSelectedNodes() {
  return getSpwashiState().selectedNodes;
}

export function getSpwashiPerspectiveMap() {
  return getSpwashiState().perspectiveMap;
}

export function getSpwashiEditor() {
  return getSpwashiState().spwEditor;
}

export function playSpwashiSound(sound) {
  return getSpwashiState().playSound(sound);
}

export function isSpwashiMinimalismEnabled() {
  return getSpwashiMinimalismEnabled();
}

export function getSpwashiSocket() {
  return getSpwashiState().socket;
}
