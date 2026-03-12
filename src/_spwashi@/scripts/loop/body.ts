import {mapNodes, pushNode} from "../../../js/simulation/nodes/data/operate";
import {clearActiveNodes}   from "../../../js/init/hotkeys/handlers/clear-active-nodes";
import {gameState}          from "../state/state";
import {processSpwInput}    from "../../../js/modes/spw/process-spw-input";
import {pushLink}           from "../../../js/simulation/edges/data/pushLink";
import {mainLoop}           from "./head";
import type {GameState}     from "../state/state";
import type {Subject}       from "../state/subject";
import type {FactshiftSimulationNode} from "../../../ts/types/global";

const DO_ADD_NODES = true;

type StepParams = { quantity: number; counter: number };
type ConditionalResponse = [
  (params: StepParams) => boolean,
  (state: GameState) => GameState,
];

const conditionalResponses: ConditionalResponse[] = [
  [
    ({counter}) => counter >= 26,
    (state) => {
      clearActiveNodes();
      window.spwashi.simulationState.reinit();
      return {
        ...state,
        previousValue:   null,
        counterVariable: 0
      };
    }
  ],
  [
    ({quantity, counter}) => (counter % quantity) === 0,
    (state) => ({
      ...state,
      previousValue: null
    })
  ],
];

function tick(): void {
  mapNodes((node: FactshiftSimulationNode) => {
    node.fy = (node.fy ?? 0) + 25;
    node.r  = (node.r ?? 10) + 5;
  });
}

export function bodyLoop(
  speed: number,
  subject: Subject,
  {charge = 100}: {charge?: number}
): (currentState: GameState) => Promise<GameState> {
  return async (currentState) => {
    tick();
    const presumptiveState = gameState({
      counterVariable: currentState.counterVariable + 1,
    });
    const potential        = derivePotential(subject);
    const midStep          = intermediate(currentState, presumptiveState, potential);
    const currentNode      = synthesize(potential, subject, currentState, midStep);
    window.spwashi.simulationState.reinit();

    processSpwInput([
      `color=2`,
      'arrange',
      `charge=${charge}`
    ]);

    const nextState = gameState(
      currentState,
      presumptiveState,
      midStep,
      {previousValue: currentNode}
    );

    mainLoop(speed, {charge: -charge}, nextState);

    return nextState;
  };
}

function derivePotential(subject: Subject): number {
  return subject.__internalword.length;
}

function deriveNode(
  potential: number,
  subject: Subject,
  currentState: GameState
): FactshiftSimulationNode {
  const identity = subject.__internalword.split('')[currentState.counterVariable % potential];
  const fy       = 100;
  const width    = window.spwashi.parameters.width ?? window.innerWidth;
  const fx       = (((currentState.counterVariable % potential) / potential) * width) + ((1 / (2 * potential)) * width);

  return {
    id:              currentState.counterVariable,
    identity,
    fx,
    fy,
    y:               fy,
    color:           'var(--bg-start)',
    r:               20,
    text:            { fontSize: 50, fy: 50, color: 'white' },
    collisionRadius: 100,
  };
}

function intermediate(currentState: GameState, presumptiveState: GameState, potential: number): GameState {
  let intermediateState = gameState(currentState, presumptiveState);
  const stepParameters: StepParams = {
    quantity: potential,
    counter:  currentState.counterVariable,
  };
  conditionalResponses.forEach(([condition, callback]) => {
    if (condition(stepParameters)) {
      intermediateState = gameState(intermediateState, callback(intermediateState));
    }
  });
  return intermediateState;
}

function synthesize(
  potential: number,
  aggregate: Subject,
  currentState: GameState,
  intermediateState: GameState
): FactshiftSimulationNode | null {
  if (!DO_ADD_NODES) return null;

  const currentNode = deriveNode(potential, aggregate, currentState);
  pushNode(currentNode);

  const previousNode = intermediateState.previousValue as FactshiftSimulationNode | null;
  if (previousNode) {
    pushLink(window.spwashi.links, {
      source:   currentNode,
      target:   previousNode,
      strength: .3
    });
  }
  return currentNode;
}
