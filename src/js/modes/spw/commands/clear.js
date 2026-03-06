import {removeAllNodes} from "../../../simulation/nodes/data/set";
import {removeAllLinks} from "../../../simulation/edges/data/set";
import {reinitSpwashi} from "../../../spwashi/simulation-state";

export function runClearCommand() {
  removeAllNodes();
  removeAllLinks();
  reinitSpwashi();
}
