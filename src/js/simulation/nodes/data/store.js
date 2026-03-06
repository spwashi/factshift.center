import {getAllNodes} from "./selectors/multiple";
import {getSpwashiItem, setSpwashiItem} from "../../../spwashi/storage";

export const cacheNode        = node => {
  setSpwashiItem('nodes', getAllNodes());
}
export const readNodePosition = node => {
  const nodes    = getSpwashiItem('nodes') || [];
  const readNode = nodes.find(n => n.id === node.id);
  if (readNode) return readNode;
  return {};
}
