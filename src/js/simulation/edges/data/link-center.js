import {initCenterNode} from "../../nodes/data/initCenterNode";
import {pushLink}       from "./pushLink";
import {getSpwashiNode, reinitSpwashi} from "../../../spwashi/simulation-state";

export function linkToCenter(nodes) {
  const id = initCenterNode();
  reinitSpwashi();
  const links = [];
  for (let node of nodes) {
    const link = {
      source:   node.id,
      target:   getSpwashiNode(id).id,
      strength: 0.1
    };
    pushLink(links, link);
  }
  return links;
}
