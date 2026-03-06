import { getNodeCollection } from "../../nodes/management/collection.js";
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

export function getDefaultRects() {
  const spwashi = getSpwashiState();
  const parameters = getSpwashiParameters();
  const forces = getSpwashiForces();
  const nodeParameters = getSpwashiNodeParameters();
  const simulation = getSpwashiSimulation();
  return [
    {
      title: 'Counter',
      x:     0,
      width: 0,
      calc:  d => d.width = getSpwashiSimulationCounter() * 1
    },
    {
      title: 'Alpha',
      x:     0,
      width: 0,
      calc:  d => d.width = simulation.alpha() * (parameters.width || 0)
    },
    {
      title: 'Alpha Decay',
      x:     0,
      width: 0,
      calc:  d => d.width = simulation.alphaDecay() * (parameters.width || 0)
    },
    {
      title: 'Charge',
      x:     0,
      width: 0,
      calc:  d => {
        d.title = 'Charge: ' + forces.charge;
        d.width = forces.charge;
      }
    },
    {
      title: 'Velocity Decay',
      x:     0,
      width: 0,
      calc:  d => d.width = simulation.velocityDecay() * (parameters.width || 0)
    },
    {
      title: 'Zoom',
      x:     0,
      width: 1,
      calc:  d => d.title = `Zoom: ${spwashi.zoomTransform?.k || 1}`
    },
    {
      title: 'Node Quantity',
      x:     0,
      width: 0,
      calc:  d => {
        let nodeCount = getNodeCollection().length;
        d.title       = 'Node Count: ' + nodeCount;

        return d.width = nodeCount;
      }
    },
    {
      title: 'Node Queue Count',
      x:     0,
      width: 0,
      calc:  d => {
        const nodeCount = nodeParameters.count;

        d.title = 'Node Queue Count: ' + nodeCount;
        d.width = nodeCount;
      }
    },
  ].map((r, i) => {
    r.height = 20;
    r.y      = i * 20;
    return r;
  });
}
