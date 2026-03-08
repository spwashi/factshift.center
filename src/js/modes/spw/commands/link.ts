import {getAllNodes} from "../../../simulation/nodes/data/selectors/multiple";
import {appendLinks} from "../../../simulation/edges/management/index";
import type {SpwSideEffects} from "../types";

export function runLinkCommand(sideEffects: SpwSideEffects): void {
  const nodes = getAllNodes();
  if (nodes.length < 2) {
    return;
  }
  nodes.forEach((node, i) => {
    const source = nodes[i];
    const target = nodes[(i + 1) % nodes.length];
    appendLinks({source, target, strength: .1});
  });
  sideEffects.physicsChange = true;
}
