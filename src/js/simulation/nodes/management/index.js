import { getNode } from "../data/selectors/single";
import { filterNode } from "../data/filter";
import { normalize } from "../data/normalize";
import { processNode } from "../data/process.js";
import { cacheNode } from "../data/store";
import { initNodes } from "../model/init";
import { updateNodes } from "../render/join.js";
export {
  forEachNodeCollection,
  getNodeCollection,
  mapNodeCollection,
  setNodeCollection,
} from "./collection";
export {
  clearNodeCollection,
  filterNodeCollection,
  pushNodes,
  pushUniqueNodes,
  removeNodeFromCollection,
  replaceNodeCollection,
  trimNodeCollection,
} from "./mutation";

export const NODE_MANAGER = {
  getNode,
  initNodes,
  normalize,
  updateNodes,
  filterNode,
  processNode,
  cacheNode,
};
