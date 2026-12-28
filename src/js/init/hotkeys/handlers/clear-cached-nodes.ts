import {clearCachedSpwashiNodes} from "../../../spwashi/simulation-state";
import {sayNearHandle} from "../../../ui/handle-said";

/** Stratum S2 (page arrangement): clear saved nodes, container frames, and word pins for this page. */
export function clearCachedNodes() {
  clearCachedSpwashiNodes();
  sayNearHandle('page saves cleared · docs & habits kept');
}
