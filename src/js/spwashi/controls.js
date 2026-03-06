import {
  clearCachedSpwashiNodes as clearSimulationNodes,
  getSpwashiNode as getSimulationNode,
  getSpwashiNodeImageHref as getSimulationNodeImageHref,
  getSpwashiSimulation as getSimulationInstance,
  reinitSpwashi as reinitSimulation,
  tickSpwashi as tickSimulation,
} from "./simulation-state";
import {
  getSpwashiEditor as getEditorElement,
  getSpwashiPerspectiveMap as getEditorPerspectiveMap,
  getSpwashiSelectedNodes as getEditorSelectedNodes,
} from "./editor-state";
import { isSpwashiMinimalismEnabled as getSpwashiMinimalismEnabled } from "./ui";
import { getSpwashiState } from "./state";

export function getSpwashiSimulation() {
  return getSimulationInstance();
}

export function reinitSpwashi() {
  return reinitSimulation();
}

export function tickSpwashi() {
  return tickSimulation();
}

export function clearCachedSpwashiNodes() {
  return clearSimulationNodes();
}

export function getSpwashiNode(id, colorindex) {
  return getSimulationNode(id, colorindex);
}

export function getSpwashiNodeImageHref(node) {
  return getSimulationNodeImageHref(node);
}

export function getSpwashiSelectedNodes() {
  return getEditorSelectedNodes();
}

export function getSpwashiPerspectiveMap() {
  return getEditorPerspectiveMap();
}

export function getSpwashiEditor() {
  return getEditorElement();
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
