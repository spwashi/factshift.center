import {removeClusterNodes} from "../../../simulation/nodes/data/set";
import {pushNode}           from "../../../simulation/nodes/data/operate";
import {appendLinks}        from "../../../simulation/edges/management/index.js";
import {getAllNodes}        from "../../../simulation/nodes/data/selectors/multiple";

function getCluster(node) {
  return 'cluster:' + node.colorindex;
}

export function runClusterCommand(sideEffects) {
  const nodeGroups = getAllNodes().reduce((acc, node) => {
    const cluster = getCluster(node);
    acc[cluster]  = acc[cluster] || [];
    acc[cluster].push(node);
    return acc;
  }, {});
  removeClusterNodes();
  Object.entries(nodeGroups)
        .forEach(([cluster, nodes]) => {
          const clusterNode = {
            identity: cluster,
            kind:     '__cluster',
            r:        100,
            charge:   1000
          };
          pushNode(clusterNode);
          nodes.forEach(node => {
            appendLinks({source: clusterNode, target: node, strength: 1});
          });
        });
  sideEffects.physicsChange = true;
}
