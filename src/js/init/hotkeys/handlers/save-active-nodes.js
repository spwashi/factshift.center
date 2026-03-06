import {getAllNodes} from "../../../simulation/nodes/data/selectors/multiple";
import {forEachNode} from "../../../simulation/nodes/data/operate";
import {NODE_MANAGER} from "../../../simulation/nodes/nodes";
import {acknowledgeSpwashiLonging} from "../../../spwashi/callbacks";
import {getSpwashiSocket} from "../../../spwashi/integration";
import {refreshSpwashiNodeInputs} from "../../../spwashi/node-input";
import {setSpwashiItem} from "../../../spwashi/storage";

export function saveActiveNodes() {
  const socket = getSpwashiSocket();
  if (!socket) {
    acknowledgeSpwashiLonging('wondering about websocket connection');
    return;
  }
  const nodes = getAllNodes();
  forEachNode(NODE_MANAGER.cacheNode);
  setSpwashiItem('parameters.nodes-input', nodes);
  setSpwashiItem('parameters.nodes-input-map-fn-string', 'data => data');
  refreshSpwashiNodeInputs();

  console.log('ws://', {updates: nodes});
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
