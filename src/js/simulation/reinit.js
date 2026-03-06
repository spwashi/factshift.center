import { initializeForces } from "./forces";
import { initSvgProperties, simulationElements } from "./basic";

async function loadRenderPipeline() {
  const { createSimulationRenderPipeline } = await import("../../ts/simulation/render/pipeline");
  return createSimulationRenderPipeline();
}

// Reinitialize the simulation
export async function reinit() {
  try {
    // Initialize SVG properties
    initSvgProperties(simulationElements.svg);

    window.spwashi.counter = 0;

    const renderPipeline = await loadRenderPipeline();
    const scene = renderPipeline.createScene(window.spwashi);

    const simulation = window.spwashi.simulation;
    renderPipeline.bindScene(scene, simulation);

    // Initialize forces for the simulation
    initializeForces();

    const { tick, internalTicker } = renderPipeline.createTicker(scene, simulation);
    window.spwashi.tick = tick;
    window.spwashi.internalTicker = internalTicker;

    // Attach the ticker to the simulation's 'tick' event
    simulation.on('tick', window.spwashi.internalTicker);

    // Update the output element with current parameters
    const outputElement = document.querySelector('#output');
    if (!outputElement) {
      window.spwashi.callbacks.acknowledgeLonging('wondering about output');
      return;
    }
    outputElement.innerHTML = JSON.stringify(window.spwashi.parameters, null, 2);

  } catch (error) {
    console.error('Error during reinit:', error);
    window.spwashi.callbacks.acknowledgeLonging('Error during reinit');
  }
}
