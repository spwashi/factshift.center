import {forEachNode} from "../../../simulation/nodes/data/operate";
import type {FactshiftSimulationNode} from "../../../../ts/types/global";

export function runBaneCommand(): void {
  forEachNode((node: FactshiftSimulationNode) => {
    node.stroke = 'grey';
  });
}
