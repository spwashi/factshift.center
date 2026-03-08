import { getNodeCollection } from "../../nodes/management/collection";
import {
  getSpwashiForces,
  getSpwashiNodeParameters,
  getSpwashiParameters,
} from "../../../spwashi/parameters";
import { getSpwashiState } from "../../../spwashi/state";
import {
  getSpwashiSimulation,
  getSpwashiSimulationCounter,
} from "../../../spwashi/simulation-state";
import type { FactshiftRect } from "../../../../ts/types/global";

function createTelemetryRect(
  title: string,
  calc: FactshiftRect["calc"],
): FactshiftRect {
  return {
    title,
    x: 0,
    y: 0,
    width: 0,
    height: 20,
    calc,
  };
}

export function getDefaultRects(): FactshiftRect[] {
  const spwashi = getSpwashiState();
  const parameters = getSpwashiParameters();
  const forces = getSpwashiForces();
  const nodeParameters = getSpwashiNodeParameters();
  const simulation = getSpwashiSimulation();
  return [
    createTelemetryRect('Counter', (rect: FactshiftRect) => {
      rect.width = getSpwashiSimulationCounter();
    }),
    createTelemetryRect('Alpha', (rect: FactshiftRect) => {
      rect.width = simulation.alpha() * (parameters.width || 0);
    }),
    createTelemetryRect('Alpha Decay', (rect: FactshiftRect) => {
      rect.width = simulation.alphaDecay() * (parameters.width || 0);
    }),
    createTelemetryRect('Charge', (rect: FactshiftRect) => {
        const charge = Number(forces.charge ?? 0);
        rect.title = 'Charge: ' + charge;
        rect.width = charge;
    }),
    createTelemetryRect('Velocity Decay', (rect: FactshiftRect) => {
      rect.width = simulation.velocityDecay() * (parameters.width || 0);
    }),
    {
      ...createTelemetryRect('Zoom', (rect: FactshiftRect) => {
        rect.title = `Zoom: ${spwashi.zoomTransform?.k || 1}`;
      }),
      width: 1,
    },
    createTelemetryRect('Node Quantity', (rect: FactshiftRect) => {
        const nodeCount = getNodeCollection().length;
        rect.title      = 'Node Count: ' + nodeCount;

        return rect.width = nodeCount;
    }),
    createTelemetryRect('Node Queue Count', (rect: FactshiftRect) => {
        const nodeCount = nodeParameters.count ?? 0;

        rect.title = 'Node Queue Count: ' + nodeCount;
        rect.width = nodeCount;
    }),
  ].map((rect, index) => {
    rect.y      = index * 20;
    return rect;
  });
}
