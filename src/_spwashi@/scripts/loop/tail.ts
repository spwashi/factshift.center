import {filterNodes}   from "../../../js/simulation/nodes/data/set";
import {mapNodes}      from "../../../js/simulation/nodes/data/operate";
import {gameState}     from "../state/state";
import {resolveStatus} from "../state/status";
import type {LoopObject}  from "../state/object";
import type {GameState}   from "../state/state";
import type {LoopStatus}  from "../state/status";
import type {FactshiftSimulationNode} from "../../../ts/types/global";

type Condition = (status: LoopStatus) => boolean;
type Response  = (status: LoopStatus) => void;

const postConditionalResponses: [Condition, Response][] = [
  [
    ({counter, quantity}) => counter >= (quantity * 5),
    ({quantity, interval}) => {
      setTimeout(() => {
        filterNodes((node: FactshiftSimulationNode) => node.kind !== '__boon');
        mapNodes((node: FactshiftSimulationNode) => { node.fy = ((node.fy ?? node.y ?? 0) + 10); });
      }, (interval * quantity * 2 / 3))
    }
  ],
  [
    ({counter, quantity}) => (counter % quantity) === 0,
    ({quantity, interval}) => {
      const result = window.spwashi.actions.boon(interval / 2, quantity);
      if (result && typeof result === 'object' && 'then' in result) {
        (result as Promise<FactshiftSimulationNode[]>).then(nodes => {
          nodes.forEach(node => { node.fy = (node.fy ?? 0) + 50; });
          window.spwashi.simulationState.reinit();
        });
      }
    }
  ],
];

export function postLoop(object: LoopObject): (currentState: GameState) => GameState {
  return (currentState) => {
    const status          = resolveStatus(object, currentState);
    let intermediateState = gameState(currentState);
    postConditionalResponses.forEach(([condition, callback]) => {
      if (condition(status)) {
        callback(status);
        intermediateState = gameState(intermediateState);
      }
    });

    return gameState(intermediateState);
  };
}
