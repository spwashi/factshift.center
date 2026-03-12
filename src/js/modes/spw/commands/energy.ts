import { getSpwashiSimulation } from "../../../spwashi/simulation-state";
import { getAllNodes } from "../../../simulation/nodes/data/selectors/multiple";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

/** Cool the simulation — let it settle to equilibrium */
export function runSettleCommand(): void {
  const simulation = getSpwashiSimulation();
  simulation.alpha(0.01);
  simulation.alphaTarget(0);
  simulation.alphaDecay(0.05);
}

/** Inject energy — scatter nodes outward from center */
export function runShakeCommand(): void {
  const simulation = getSpwashiSimulation();
  const nodes = getAllNodes();

  for (const node of nodes) {
    const angle = Math.random() * Math.PI * 2;
    const impulse = 20 + Math.random() * 30;
    node.vx = (node.vx ?? 0) + Math.cos(angle) * impulse;
    node.vy = (node.vy ?? 0) + Math.sin(angle) * impulse;
  }

  simulation.alpha(1);
  simulation.restart();
}
