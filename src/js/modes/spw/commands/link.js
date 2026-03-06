import {getAllNodes} from "../../../simulation/nodes/data/selectors/multiple";
import {appendLinks} from "../../../simulation/edges/management/index.js";

export function runLinkCommand(sideEffects) {
  const nodes = getAllNodes();
  nodes.forEach((node, i) => {
    const source = nodes[i];
    const target = nodes[(i + 1) % nodes.length];
    appendLinks({source, target, strength: .1})
  });
  sideEffects.physicsChange = true;
}
