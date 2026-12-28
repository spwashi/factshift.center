import {removeAllNodes} from "../../../simulation/nodes/data/set";
import {removeAllLinks} from "../../../simulation/edges/data/set";
import {clearSelection} from "../../../simulation/selection";
import {resetStageView} from "../../../simulation/camera";
import {getDocumentDataIndex} from "../../../modes/dataindex/util";
import {getSpwashiPerspectiveMap} from "../../../spwashi/editor-state";
import {reinitSpwashi} from "../../../spwashi/simulation-state";
import {setHeldLine} from "../../../modes/spw/held-line";
import {dismissFileMap} from "../../../modes/spw/file-map";
import {sayNearHandle} from "../../../ui/handle-said";

/**
 * Stratum S0 (live stage): clear active nodes, links, document field, held line,
 * selection, and camera pan/zoom so the quiet optical bench returns immediately.
 * Saved page nodes, authored docs, and instrument habits stay untouched.
 */
export function clearActiveNodes() {
  dismissFileMap();
  clearSelection();
  removeAllNodes();
  removeAllLinks();
  getSpwashiPerspectiveMap()?.delete(getDocumentDataIndex());
  setHeldLine('', { project: false, address: true, title: true });
  resetStageView();
  reinitSpwashi();
  sayNearHandle('stage cleared · page saves, docs & habits kept');
}
