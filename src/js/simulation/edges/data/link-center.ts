import {initCenterNode} from "../../nodes/data/initCenterNode";
import {pushLink}       from "./pushLink";
import {getSpwashiNode, reinitSpwashi} from "../../../spwashi/simulation-state";
import type {
  FactshiftSimulationLink,
  FactshiftSimulationNode,
} from "../../../../ts/types/global";

export function linkToCenter(
  nodes: FactshiftSimulationNode[],
): FactshiftSimulationLink[] {
  const id = initCenterNode();
  reinitSpwashi();
  const centerNode = getSpwashiNode(id);
  if (!centerNode?.id) {
    return [];
  }

  const links: FactshiftSimulationLink[] = [];
  for (const node of nodes) {
    if (node.id === undefined) continue;
    const link = {
      source:   node.id,
      target:   centerNode.id,
      strength: 0.1
    };
    pushLink(links, link);
  }
  return links;
}
