import { getNode } from "../data/selectors/single.js";
import { filterNode } from "../data/filter.js";
import { normalize } from "../data/normalize.js";
import { processNode } from "../data/process.js";
import { cacheNode } from "../data/store.js";
import { initNodes } from "../model/init.js";
import { updateNodes } from "../render/join.js";
export {
  forEachNodeCollection,
  getNodeCollection,
  mapNodeCollection,
  setNodeCollection,
} from "./collection.js";
export {
  clearNodeCollection,
  filterNodeCollection,
  pushNodes,
  pushUniqueNodes,
  removeNodeFromCollection,
  replaceNodeCollection,
  trimNodeCollection,
} from "./mutation.js";

export const NODE_MANAGER = {
  getNode,
  initNodes,
  normalize,
  updateNodes,
  filterNode,
  processNode,
  cacheNode,
};
