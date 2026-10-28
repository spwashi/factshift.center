import {pushNode} from "./operate";
import {processNode} from "./process";
import {nextNodeName} from "./names";
import { getSpwashiNodeParameters, getSpwashiParameters } from "../../../spwashi/parameters";
import { reinitSpwashi } from "../../../spwashi/simulation-state";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

export function generateNodes(n?: number): FactshiftSimulationNode[] {
  const parameters = getSpwashiParameters();
  const nodeParameters = getSpwashiNodeParameters();
  const count = Math.max(0, n ?? nodeParameters.count ?? 0);
  const stamp = Date.now();
  const nodes = Array.from({ length: count }, (_, index) => ({
    // Its own id, so the selection a batch arrives in holds.
    id:       `generated-${stamp}-${index}`,
    // A site's own name for new nodes (boon.land's *), else the names word:
    // the identity below is a key, not a name to show.
    name:     parameters.defaultName || nextNodeName(),
    identity: `${Date.now()}-${index}-${Math.random()}`,
    text: {
      color: 'white'
    }
  }) satisfies FactshiftSimulationNode);
  const processedNodes = nodes.map((node, index) => processNode(node, index));
  pushNode(...processedNodes);
  reinitSpwashi();
  return nodes;
}
