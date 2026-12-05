import { clearFixedPositions } from "../init/hotkeys/handlers/clear-fixed-positions";
import { moreNodes } from "../init/hotkeys/handlers/more-nodes";
import {acknowledgeSpwashiLonging} from "../spwashi/callbacks";
import {
  getSpwashiSimulation,
  reinitSpwashi,
  tickSpwashi,
} from "../spwashi/simulation-state";
import { getAllNodes } from "../simulation/nodes/data/selectors/multiple";
import { isMotionPaused, sayInNodePanel, setMotionPaused, syncMotionState, watchNodePanel } from "./node-panel";
import { initPhysicsParams } from "./physics-params";
import { initNodeSelectArrange } from "./node-select-arrange";
import { initCardFolds } from "./card-folds";

function getControlButton(
  controls: Element,
  selector: string,
): HTMLButtonElement | null {
  return controls.querySelector<HTMLButtonElement>(selector);
}

/**
 * The node tool's canvas and motion cards. More adds a batch, selected, as
 * the menu's more does; loose lets every placed node go; play and pause the
 * simulation (play warms it and lets it cool, so it settles on its own);
 * step moves it one tick; restart lays it out again.
 */
export function initializeForceSimulationControls(): void {
  const forceSimulation = getSpwashiSimulation();

  const controls = document.querySelector<HTMLElement>('#controls');
  if (!controls) {
    acknowledgeSpwashiLonging('wondering about controls');
    return;
  }

  const tickButton = getControlButton(controls, '.tick');
  const playButton = getControlButton(controls, '.play');
  const reinitButton = getControlButton(controls, '.reinit');
  const clearFixedButton = getControlButton(controls, '.clear-fixed-positions');
  const generateNodesButton = getControlButton(controls, '.generate-nodes');
  if (!tickButton || !playButton || !reinitButton || !clearFixedButton || !generateNodesButton) {
    acknowledgeSpwashiLonging('wondering about simulation control buttons');
    return;
  }

  tickButton.onclick = () => {
    forceSimulation.stop();
    setMotionPaused(true);
    tickSpwashi();
    sayInNodePanel('one step; paused');
  };

  playButton.onclick = () => {
    if (isMotionPaused()) {
      setMotionPaused(false);
      forceSimulation.alpha(Math.max(forceSimulation.alpha(), 0.3)).restart();
      sayInNodePanel('playing; it settles on its own');
    } else {
      forceSimulation.stop();
      setMotionPaused(true);
      sayInNodePanel('paused');
    }
  };

  reinitButton.onclick = () => {
    setMotionPaused(false);
    reinitSpwashi();
    sayInNodePanel('laid out again');
  };

  clearFixedButton.onclick = () => {
    const placed = getAllNodes().filter(node => node.placed || node.fx != null).length;
    clearFixedPositions();
    forceSimulation.alpha(Math.max(forceSimulation.alpha(), 0.2)).restart();
    sayInNodePanel(placed ? `${placed} let go` : 'none were placed');
  };

  generateNodesButton.onclick = () => {
    const before = getAllNodes().length;
    moreNodes();
    sayInNodePanel(`${getAllNodes().length - before} more, selected`);
  };

  initPhysicsParams();
  initNodeSelectArrange();
  initCardFolds(document.getElementById('node-panel') ?? document);
  watchNodePanel();
  syncMotionState();
}
