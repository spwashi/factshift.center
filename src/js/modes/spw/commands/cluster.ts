import {removeClusterNodes} from "../../../simulation/nodes/data/set";
import {pushNode}           from "../../../simulation/nodes/data/operate";
import {appendLinks}        from "../../../simulation/edges/management/index";
import {getAllNodes}        from "../../../simulation/nodes/data/selectors/multiple";
import type {FactshiftSimulationNode} from "../../../../ts/types/global";
import type {SpwSideEffects} from "../types";

function getCluster(node: FactshiftSimulationNode): string {
  return 'cluster:' + node.colorindex;
}

export function runClusterCommand(sideEffects: SpwSideEffects): void {
  const nodeGroups = getAllNodes().reduce<Record<string, FactshiftSimulationNode[]>>((acc, node) => {
    const cluster = getCluster(node);
    acc[cluster]  = acc[cluster] || [];
    acc[cluster].push(node);
    return acc;
  }, {});
  removeClusterNodes();
  Object.entries(nodeGroups)
        .forEach(([cluster, nodes]) => {
          const clusterNode: FactshiftSimulationNode = {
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
