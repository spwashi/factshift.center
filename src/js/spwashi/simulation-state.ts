import type {
  FactshiftSimulationNode,
  FactshiftSimulationStateSurface,
} from "../../ts/types/global";
import { getSpwashiState } from "./state";

export function getSpwashiSimulationState(): FactshiftSimulationStateSurface {
  return getSpwashiState().simulationState;
}

export function getSpwashiSimulation(): NonNullable<
  FactshiftSimulationStateSurface["instance"]
> {
  const simulation = getSpwashiSimulationState().instance;
  if (!simulation) {
    throw new Error("window.spwashi.simulationState.instance is not initialized");
  }
  return simulation;
}

export function reinitSpwashi(): void {
  return getSpwashiSimulationState().reinit();
}

export function tickSpwashi(): void | undefined {
  return getSpwashiSimulationState().tick?.();
}

export function clearCachedSpwashiNodes(): void | undefined {
  return getSpwashiSimulationState().clearCachedNodes?.();
}

export function getSpwashiSimulationCounter(): number {
  return getSpwashiSimulationState().counter;
}

export function getSpwashiNode(
  id: unknown,
  colorindex?: unknown,
): FactshiftSimulationNode | undefined {
  return getSpwashiSimulationState().getNode?.(id, colorindex);
}

export function getSpwashiNodeImageHref(
  node: FactshiftSimulationNode,
): string | undefined {
  return getSpwashiSimulationState().getNodeImageHref?.(node);
}
