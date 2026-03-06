import {generateNodes} from "../simulation/nodes/data/generate";
import {forEachNode}   from "../simulation/nodes/data/operate";
import {acknowledgeSpwashiLonging} from "../spwashi/callbacks";
import {
  getSpwashiSimulation,
  reinitSpwashi,
  tickSpwashi,
} from "../spwashi/simulation-state";

export function initializeForceSimulationControls() {
  const forceSimulation = getSpwashiSimulation();

  const controls = document.querySelector('#controls');
  if (!controls) {
    acknowledgeSpwashiLonging('wondering about controls');
    return;
  }

  const tickButton   = controls.querySelector('.tick');
  tickButton.onclick = () => {
    tickSpwashi();
  };

  const startButton   = controls.querySelector('.start');
  startButton.onclick = () => {
    forceSimulation.restart();
  };

  const stopButton   = controls.querySelector('.stop');
  stopButton.onclick = () => {
    forceSimulation.stop();
  };

  const reinitButton   = controls.querySelector('.reinit');
  reinitButton.onclick = () => {
    reinitSpwashi();
  };

  const clearFixedButton   = controls.querySelector('.clear-fixed-positions');
  clearFixedButton.onclick = () => {
    forEachNode(node => {
      node.fx = undefined;
      node.fy = undefined;
    });
  }

  const generateNodesButton   = controls.querySelector('.generate-nodes');
  generateNodesButton.onclick = generateNodes;
}
