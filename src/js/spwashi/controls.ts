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
import { getSpwashiSocket as getIntegrationSocket } from "./integration";
import { playSpwashiSound as playMediaSound } from "./media";
import { isSpwashiMinimalismEnabled as getSpwashiMinimalismEnabled } from "./ui";

export function getSpwashiSimulation() {
  return getSimulationInstance();
}

export function reinitSpwashi(): void {
  return reinitSimulation();
}

export function tickSpwashi(): void | undefined {
  return tickSimulation();
}

export function clearCachedSpwashiNodes(): void | undefined {
  return clearSimulationNodes();
}

export function getSpwashiNode(id: unknown, colorindex?: unknown) {
  return getSimulationNode(id, colorindex);
}

export function getSpwashiNodeImageHref(node: Parameters<typeof getSimulationNodeImageHref>[0]) {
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

export function playSpwashiSound(sound: string): void {
  return playMediaSound(sound);
}

export function isSpwashiMinimalismEnabled(): boolean {
  return getSpwashiMinimalismEnabled();
}

export function getSpwashiSocket(): WebSocket | null {
  return getIntegrationSocket();
}
