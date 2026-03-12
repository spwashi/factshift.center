import type {
  FactshiftActionSurface,
  FactshiftSimulationNode,
} from "../../ts/types/global";
import { getSpwashiState } from "./state";

export function getSpwashiActions(): FactshiftActionSurface {
  return getSpwashiState().actions;
}

export function assignSpwashiActions(
  actions: Partial<FactshiftActionSurface>,
): FactshiftActionSurface {
  return Object.assign(getSpwashiActions(), actions);
}

export function runSpwashiBoon(nodeTimeout?: number, nodeCount?: number): unknown {
  return getSpwashiActions().boon(nodeTimeout, nodeCount);
}

export function runSpwashiBane(data?: FactshiftSimulationNode[]): unknown {
  return getSpwashiActions().bane(data);
}

export function runSpwashiBone(): unknown {
  return getSpwashiActions().bone();
}

export function runSpwashiBonk(nodes?: FactshiftSimulationNode[]): unknown {
  return getSpwashiActions().bonk(nodes);
}

export function runSpwashiHonk(): unknown {
  return getSpwashiActions().honk();
}

export function runSpwashiBoof(nodes?: FactshiftSimulationNode[]): unknown {
  return getSpwashiActions().boof(nodes);
}

export function runSpwashiLore(nodes?: FactshiftSimulationNode[], context?: string): unknown {
  return getSpwashiActions().lore(nodes, context);
}
