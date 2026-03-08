import {forEachNode} from "../../../simulation/nodes/data/operate";
import type {FactshiftSimulationNode} from "../../../../ts/types/global";

export function runFreezeCommand(): void {
  forEachNode((node: FactshiftSimulationNode) => {
    node.fx = node.x;
    node.fy = node.y;
  });
}
