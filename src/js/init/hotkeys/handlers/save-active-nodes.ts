import {getAllNodes} from "../../../simulation/nodes/data/selectors/multiple";
import {forEachNode} from "../../../simulation/nodes/data/operate";
import {NODE_MANAGER} from "../../../simulation/nodes/nodes";
import {acknowledgeSpwashiLonging} from "../../../spwashi/callbacks";
import {getSpwashiSocket} from "../../../spwashi/integration";
import {refreshSpwashiNodeInputs} from "../../../spwashi/node-input";
import {setSpwashiItem} from "../../../spwashi/storage";
import { markSaved } from "../../../ui/save-state";
import { frameParentName, saveIntoFrame } from "../../../modes/spw/frame-page";
import { sayNearHandle } from "../../../ui/handle-said";

export function saveActiveNodes() {
  const nodes = getAllNodes();
  forEachNode(NODE_MANAGER.cacheNode);
  setSpwashiItem('parameters.nodes-input', nodes);
  setSpwashiItem('parameters.nodes-input-map-fn-string', 'data => data');
  markSaved();
  refreshSpwashiNodeInputs();
  // On a page entered from a node, a save also writes this page's line into
  // the parent line, in the node's place (frame-page.ts).
  if (saveIntoFrame()) sayNearHandle(`saved into ${frameParentName()}`);

  const socket = getSpwashiSocket();
  if (!socket || socket.readyState !== WebSocket.OPEN) return;
  socket.send(JSON.stringify({
    route_id: window.location.pathname,
    user_id: 'user_id',
    updates: nodes.map(node => ({
      id: node.id,
      name: node.name,
      x: node.x,
      y: node.y,
    }))
  }));
}
