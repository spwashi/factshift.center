import type { SimulationRenderPipeline } from "../../ts/simulation/render/pipeline";

import { initializeForces } from "./forces";
import { initSvgProperties, simulationElements } from "./basic";
import {
  assignSpwashiBindings,
  assignSpwashiState,
  ensureSpwashiInterface,
} from "../spwashi/interface";
import { renderWorkbenchRuntime } from "../modes/spw/workbench-runtime";
import {
  getSpwashiSimulation,
  getSpwashiSimulationState,
} from "../spwashi/simulation-state";

async function loadRenderPipeline(): Promise<SimulationRenderPipeline> {
  const { createSimulationRenderPipeline } = await import("../../ts/simulation/render/pipeline");
  return createSimulationRenderPipeline();
}

// Reinitialize the simulation
export async function reinit(): Promise<void> {
  const spwashi = ensureSpwashiInterface();
  try {
    // Initialize SVG properties
    initSvgProperties(simulationElements.svg);

    assignSpwashiState({ counter: 0 });

    const renderPipeline = await loadRenderPipeline();
    const scene = renderPipeline.createScene(spwashi);

    const simulation = getSpwashiSimulation();
    renderPipeline.bindScene(scene, simulation);

    // Initialize forces for the simulation
    initializeForces();

    const { tick, internalTicker } = renderPipeline.createTicker(scene, simulation);
    assignSpwashiBindings({ tick, internalTicker });

    // Attach the ticker to the simulation's 'tick' event
    simulation.on('tick.render', null);
    simulation.on('tick.render', internalTicker);

    // Update the output element with current parameters
    const outputElement = document.querySelector<HTMLElement>('#output');
    if (!outputElement) {
      spwashi.callbacks.acknowledgeLonging('wondering about output');
      return;
    }
    const latestRun = spwashi.workbench?.getLatestRun();
    if (latestRun) {
      renderWorkbenchRuntime(latestRun);
    } else {
      outputElement.textContent = JSON.stringify(spwashi.parameters, null, 2);
    }

  } catch (error: unknown) {
    console.error('Error during reinit:', error);
    spwashi.callbacks.acknowledgeLonging('Error during reinit');
  }
}
