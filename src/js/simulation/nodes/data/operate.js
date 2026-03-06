import {
  forEachNodeCollection,
  mapNodeCollection,
} from "../management/collection";
import { pushNodes } from "../management/mutation";

export function pushNode(...nodes) {
  pushNodes(...nodes);
}

export function mapNodes(fn) {
  return mapNodeCollection(fn);
}

export function forEachNode(fn) {
  forEachNodeCollection(fn);
}
