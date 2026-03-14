import {generateNodes} from "../simulation/nodes/data/generate";
import { reheatSimulationForInteraction } from "../simulation/forces";
import {forEachNode}   from "../simulation/nodes/data/operate";
import {acknowledgeSpwashiLonging} from "../spwashi/callbacks";
import {
  getSpwashiSimulation,
  reinitSpwashi,
  tickSpwashi,
} from "../spwashi/simulation-state";
import type {FactshiftSimulationNode} from "../../ts/types/global";

function getControlButton(
  controls: Element,
  selector: string,
): HTMLButtonElement | null {
  return controls.querySelector<HTMLButtonElement>(selector);
}

export function initializeForceSimulationControls(): void {
  const forceSimulation = getSpwashiSimulation();

  const controls = document.querySelector<HTMLElement>('#controls');
  if (!controls) {
    acknowledgeSpwashiLonging('wondering about controls');
    return;
  }

  const tickButton = getControlButton(controls, '.tick');
  const startButton = getControlButton(controls, '.start');
  const stopButton = getControlButton(controls, '.stop');
  const reinitButton = getControlButton(controls, '.reinit');
  const clearFixedButton = getControlButton(controls, '.clear-fixed-positions');
  const generateNodesButton = getControlButton(controls, '.generate-nodes');
  if (
    !tickButton
    || !startButton
    || !stopButton
    || !reinitButton
    || !clearFixedButton
    || !generateNodesButton
  ) {
    acknowledgeSpwashiLonging('wondering about simulation control buttons');
    return;
  }

  tickButton.onclick = () => {
    tickSpwashi();
  };

  startButton.onclick = () => {
    reheatSimulationForInteraction();
  };

  stopButton.onclick = () => {
    forceSimulation.stop();
  };

  reinitButton.onclick = () => {
    reinitSpwashi();
  };

  clearFixedButton.onclick = () => {
    forEachNode((node: FactshiftSimulationNode) => {
      node.fx = undefined;
      node.fy = undefined;
    });
  };

  generateNodesButton.onclick = () => {
    generateNodes();
  };
}
