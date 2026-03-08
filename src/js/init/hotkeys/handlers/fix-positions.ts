import {forEachNode} from "../../../simulation/nodes/data/operate";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

export function fixPositions() {
  forEachNode((node: FactshiftSimulationNode) => {
    node.fx = node.x;
    node.fy = node.y;
  });
}
