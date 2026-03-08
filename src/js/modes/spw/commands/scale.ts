import {scaleSequential} from "d3";
import {getAllNodes}                                     from "../../../simulation/nodes/data/selectors/multiple";
import type {SpwSideEffects} from "../types";

export function runScaleCommand(_sideEffects: SpwSideEffects): void {
  // set node color according to scale
  const nodes = getAllNodes();
  const scale = scaleSequential((t: number) => `hsl(${t * 360}, 100%, 50%)`).domain([0, nodes.length]);
  nodes.forEach((node, i) => {
    node.color = scale(i);
  });
}
