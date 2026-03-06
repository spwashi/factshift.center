import {removeAllNodes} from "../../../simulation/nodes/data/set";
import {removeAllLinks} from "../../../simulation/edges/data/set";

import {getDocumentDataIndex} from "../../../modes/dataindex/util";
import {getSpwashiPerspectiveMap, reinitSpwashi} from "../../../spwashi/controls";

export function clearActiveNodes() {
  removeAllNodes();
  removeAllLinks();
  getSpwashiPerspectiveMap().delete(getDocumentDataIndex())
  reinitSpwashi();
}
