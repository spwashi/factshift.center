import {
  forEachNodeCollection,
  mapNodeCollection,
} from "../management/collection.js";
import { pushNodes } from "../management/mutation.js";

export function pushNode(...nodes) {
  pushNodes(...nodes);
}

export function mapNodes(fn) {
  return mapNodeCollection(fn);
}

export function forEachNode(fn) {
  forEachNodeCollection(fn);
}
