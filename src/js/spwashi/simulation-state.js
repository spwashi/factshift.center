import { getSpwashiState } from "./state";

export function getSpwashiSimulationState() {
  return getSpwashiState().simulationState;
}

export function getSpwashiSimulation() {
  const simulation = getSpwashiSimulationState().instance;
  if (!simulation) {
    throw new Error('window.spwashi.simulation is not initialized');
  }
  return simulation;
}

export function reinitSpwashi() {
  return getSpwashiSimulationState().reinit();
}

export function tickSpwashi() {
  return getSpwashiSimulationState().tick?.();
}

export function clearCachedSpwashiNodes() {
  return getSpwashiSimulationState().clearCachedNodes?.();
}

export function getSpwashiSimulationCounter() {
  return getSpwashiSimulationState().counter;
}

export function getSpwashiNode(id, colorindex) {
  return getSpwashiSimulationState().getNode?.(id, colorindex);
}

export function getSpwashiNodeImageHref(node) {
  return getSpwashiSimulationState().getNodeImageHref?.(node);
}
