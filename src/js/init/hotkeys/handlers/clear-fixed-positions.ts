import {forEachNode} from "../../../simulation/nodes/data/operate";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

export function clearFixedPositions() {
  forEachNode((node: FactshiftSimulationNode) => {
    node.placed = false;
    node.fx = undefined;
    node.fy = undefined;
  });
}
