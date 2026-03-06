import {getAllNodes} from "../../../simulation/nodes/data/selectors/multiple";
import {forEachNode} from "../../../simulation/nodes/data/operate";
import {NODE_MANAGER} from "../../../simulation/nodes/nodes";
import {getSpwashiSocket} from "../../../spwashi/controls";
import {getSpwashiState} from "../../../spwashi/state";
import {setSpwashiItem} from "../../../spwashi/storage";

export function saveActiveNodes() {
  const spwashi = getSpwashiState();
  const socket = getSpwashiSocket();
  const nodes = getAllNodes();
  forEachNode(NODE_MANAGER.cacheNode);
  setSpwashiItem('parameters.nodes-input', nodes);
  setSpwashiItem('parameters.nodes-input-map-fn-string', 'data => data');
  spwashi.refreshNodeInputs();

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
