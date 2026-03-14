import {
  reheatSimulationForInteraction,
  settleSimulation,
} from "../../../simulation/forces";
import { getAllNodes } from "../../../simulation/nodes/data/selectors/multiple";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

/** Cool the simulation — let it settle to equilibrium */
export function runSettleCommand(): void {
  settleSimulation();
}

/** Inject energy — scatter nodes outward from center */
export function runShakeCommand(): void {
  const nodes = getAllNodes();

  for (const node of nodes) {
    const angle = Math.random() * Math.PI * 2;
    const impulse = 20 + Math.random() * 30;
    node.vx = (node.vx ?? 0) + Math.cos(angle) * impulse;
    node.vy = (node.vy ?? 0) + Math.sin(angle) * impulse;
  }

  reheatSimulationForInteraction();
}
