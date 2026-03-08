import {NODE_MANAGER} from "../../../simulation/nodes/nodes";
import {processNode}  from "../../../simulation/nodes/data/process";
import {pushNode}     from "../../../simulation/nodes/data/operate";
import { getSpwashiParameters } from "../../../spwashi/parameters";
import {getNodeCollection} from "../../../simulation/nodes/management/collection";
import type {FactshiftSimulationNode} from "../../../../ts/types/global";
import type {SpwHandler} from "../types";

export const addHandler: SpwHandler = {
  regex:   /^add=(-?\d+)/,
  handler: (sideEffects, value) => {
    const parameters = getSpwashiParameters();
    const quantity = parseInt(value, 10);
    const baseIndex = getNodeCollection().length;
    const nodes: FactshiftSimulationNode[] = [...Array(quantity)].map((_node, i) => ({
      name: i + '',
      y:   .75 * (parameters.height ?? window.innerHeight),
      id:   `(${Date.now()})[${Math.random()}]`,
    }));
    const processedNodes = nodes.map((node, index) => {
      const normalizedNode = NODE_MANAGER.normalize(node, baseIndex + index);
      return processNode(normalizedNode, baseIndex + index);
    });
    pushNode(...processedNodes);
    sideEffects.nodesAdded.push(...processedNodes);
    sideEffects.physicsChange = true;
  }
};
