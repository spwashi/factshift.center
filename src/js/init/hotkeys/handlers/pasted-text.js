import {processRawInputAsJson} from "../../../modes/direct/mode-direct";
import {NODE_MANAGER}          from "../../../simulation/nodes/nodes";
import {pushNode}              from "../../../simulation/nodes/data/operate";
import {EDGE_MANAGER}          from "../../../simulation/edges/edges";
import {appendLinks}           from "../../../simulation/edges/management/index.js";
import {reinitSpwashi}         from "../../../spwashi/simulation-state";

export function processPastedText(clipboardText) {
  const data = processRawInputAsJson(clipboardText);
  if (!data) {
    return;
  }
  if (data.nodes.length === 0) {
    return false;
  }
  const nodes = data.nodes.filter(NODE_MANAGER.filterNode);
  nodes.forEach(NODE_MANAGER.processNode);
  pushNode(...nodes);
  const edges = EDGE_MANAGER.initLinks(data.links, nodes);
  appendLinks(...edges);
  reinitSpwashi();
  return true;
}
