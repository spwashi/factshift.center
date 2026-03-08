import {forEachNode} from "../../../simulation/nodes/data/operate";
import type {FactshiftSimulationNode} from "../../../../ts/types/global";

export function runUnfreezeCommand(): void {
  forEachNode((node: FactshiftSimulationNode) => {
    node.fx = node.fy = undefined;
  });
}
