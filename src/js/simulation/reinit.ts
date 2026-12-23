import type { SimulationRenderPipeline } from "../../ts/simulation/render/pipeline";

import { initializeForces } from "./forces";
import { dressLoose } from "./nodes/data/pictures";
import { initSvgProperties, simulationElements } from "./basic";
import {
  assignSpwashiBindings,
  assignSpwashiState,
  ensureSpwashiInterface,
} from "../spwashi/interface";
import { renderWorkbenchRuntime } from "../modes/spw/workbench-runtime";
import { paintDebug } from "../modes/debug/mode-debug";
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
    dressLoose();

    const renderPipeline = await loadRenderPipeline();
    const scene = renderPipeline.createScene(spwashi);

    const simulation = getSpwashiSimulation();
    renderPipeline.bindScene(scene, simulation);

    const { tick, internalTicker } = renderPipeline.createTicker(scene, simulation);
    assignSpwashiBindings({ tick, internalTicker });

    // Attach the ticker before initializing forces and paint once synchronously
    // so visual effects (radius, color, z-order, pins, regions) appear immediately
    // even when the simulation is paused or already cool.
    simulation.on('tick.render', null);
    simulation.on('tick.render', internalTicker);

    // Initialize forces for the simulation
    initializeForces();
    internalTicker();

    const latestRun = spwashi.workbench?.getLatestRun();
    if (latestRun) renderWorkbenchRuntime(latestRun);
    else paintDebug();

  } catch (error: unknown) {
    console.error('Error during reinit:', error);
    spwashi.callbacks.acknowledgeLonging('Error during reinit');
  }
}
