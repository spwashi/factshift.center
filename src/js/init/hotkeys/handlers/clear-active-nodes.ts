import {removeAllNodes} from "../../../simulation/nodes/data/set";
import {removeAllLinks} from "../../../simulation/edges/data/set";

import {getDocumentDataIndex} from "../../../modes/dataindex/util";
import {getSpwashiPerspectiveMap} from "../../../spwashi/editor-state";
import {reinitSpwashi} from "../../../spwashi/simulation-state";

export function clearActiveNodes() {
  removeAllNodes();
  removeAllLinks();
  getSpwashiPerspectiveMap()?.delete(getDocumentDataIndex())
  reinitSpwashi();
}
