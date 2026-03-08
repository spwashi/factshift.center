import {scaleOrdinal, scaleSequential, schemeCategory10} from "d3";
import {getAllNodes}                                     from "../../../simulation/nodes/data/selectors/multiple";
import type {SpwHandler} from "../types";

export const colorHandler: SpwHandler = {
  regex:   /^color=(-?\d+)/,
  handler: (sideEffects, value) => {
    const choice  = parseInt(value, 10);
    const reverse = Math.sign(choice) !== -1 || Object.is(choice, -0);
    const nodes   = [...getAllNodes()];
    if (reverse) {
      nodes.reverse();
    }
    const categoricalScale = scaleOrdinal<number, string>(schemeCategory10);
    const sequentialScales: Array<(index: number) => string> = [
      index => categoricalScale(index),
      scaleSequential((t: number) => `hsl(230, ${t * 100}%, 50%)`).domain([0, nodes.length]),
      scaleSequential((t: number) => `hsl(150, 70%, ${t * (100 - nodes.length)}%)`).domain([0, nodes.length]),
      scaleSequential((t: number) => `hsl(${t * 360}, 100%, 50%)`).domain([0, nodes.length]),
    ];
    const scale   = sequentialScales[Math.abs(choice) % sequentialScales.length];
    nodes.forEach((node, i) => {
      node.color = scale(i);
    });
    sideEffects.physicsChange = true;
  }
};
