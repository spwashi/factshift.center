import { runSpwashiBoon } from "../../../spwashi/actions";
import type {FactshiftSimulationNode} from "../../../../ts/types/global";


export const boonConcept: Record<
  '@node',
  (index: number, batchSize: number) => FactshiftSimulationNode
> = {
  '@node': (index, batchSize) => boonNode(index, batchSize)
};


export function boonNode(_index: number, _nodeCount: number): FactshiftSimulationNode {
  return {
    name:        '#',
    kind:        '__boon',
    r:           13,
    color:       'turquoise',
    stroke:      '#ffffff',
    strokeWidth: 1,
    colorindex:  3,
  };
}

export function runBoonCommand(): void {
  runSpwashiBoon();
}
