import {scaleSequential} from "d3";
import {getAllNodes}     from "../../../simulation/nodes/data/selectors/multiple";
import type {SpwHandler} from "../types";

export const sizeHandler: SpwHandler = {
  regex:   /^size=(\d+)/,
  handler: (sideEffects, value) => {
    const choice  = parseInt(value, 10);
    const nodes   = getAllNodes();
    const options = [
      scaleSequential((t: number) => (t + .2) * 30).domain([0, nodes.length]),
      scaleSequential((t: number) => (t + .2) * 60).domain([0, nodes.length]),
      scaleSequential((t: number) => (t + .2) * 90).domain([0, nodes.length]),
      scaleSequential((t: number) => (t + .2) * 120).domain([0, nodes.length]),
    ];
    const scale   = options[choice % options.length];
    nodes.forEach((node, i) => {
      node.r = scale(i);
    });
    sideEffects.physicsChange = true;
  }
};
