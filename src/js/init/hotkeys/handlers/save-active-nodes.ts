import {getAllNodes} from "../../../simulation/nodes/data/selectors/multiple";
import {forEachNode} from "../../../simulation/nodes/data/operate";
import {NODE_MANAGER} from "../../../simulation/nodes/nodes";
import {acknowledgeSpwashiLonging} from "../../../spwashi/callbacks";
import {getSpwashiSocket} from "../../../spwashi/integration";
import {refreshSpwashiNodeInputs} from "../../../spwashi/node-input";
import {setSpwashiItem} from "../../../spwashi/storage";
import { markSaved } from "../../../ui/save-state";

export function saveActiveNodes() {
  const nodes = getAllNodes();
  forEachNode(NODE_MANAGER.cacheNode);
  setSpwashiItem('parameters.nodes-input', nodes);
  setSpwashiItem('parameters.nodes-input-map-fn-string', 'data => data');
  markSaved();
  refreshSpwashiNodeInputs();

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
