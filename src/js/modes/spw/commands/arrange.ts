import {getAllNodes} from "../../../simulation/nodes/data/selectors/multiple";
import { getSpwashiParameters } from "../../../spwashi/parameters";
import type {SpwSideEffects} from "../types";

export function runArrangeCommand(sideEffects: SpwSideEffects): void {
  const nodes  = getAllNodes();
  if (!nodes.length) {
    return;
  }
  const parameters = getSpwashiParameters();
  const width  = parameters.width ?? window.innerWidth;
  const height = parameters.height ?? window.innerHeight;

  const columns = Math.floor(Math.sqrt(nodes.length));
  const rows    = Math.ceil(nodes.length / columns);

  nodes.forEach((node, i) => {
    node.x = ((i % columns) * width / columns) + (width / columns / 2);
    node.y  = Math.floor(i / columns) * height / rows;
  });
  sideEffects.nodesImpacted = nodes;
  sideEffects.physicsChange = true;
}
