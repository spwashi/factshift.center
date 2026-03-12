import {getAllNodes}   from "../../../simulation/nodes/data/selectors/multiple";
import {CLICKED_NODES} from "../commands/clicked";
import type {FactshiftSimulationNode} from "../../../../ts/types/global";
import type {SpwHandler} from "../types";

function getNodeGroup(node: FactshiftSimulationNode): string | number | undefined {
  return node.colorindex;
}

function groupNodes(nodes: FactshiftSimulationNode[]): Map<string | number | undefined, FactshiftSimulationNode[]> {
  const nodeGroupMap = new Map<string | number | undefined, FactshiftSimulationNode[]>();
  nodes.forEach(node => {
    const group = getNodeGroup(node);
    nodeGroupMap.set(group, nodeGroupMap.get(group) || []);
    nodeGroupMap.get(group)?.push(node);
  });
  return nodeGroupMap;
}

function getLargestGroupIndex(
  nodeGroupMap: Map<string | number | undefined, FactshiftSimulationNode[]>,
): string | number | undefined {
  let matchingGroup: string | number | undefined;
  nodeGroupMap.forEach((nodes, group) => {
    if (
      matchingGroup === undefined
      || nodes.length > (nodeGroupMap.get(matchingGroup)?.length ?? 0)
    ) {
      matchingGroup = group;
    }
  });
  return matchingGroup;
}

function getSmallestGroupIndex(
  nodeGroupMap: Map<string | number | undefined, FactshiftSimulationNode[]>,
): string | number | undefined {
  let matchingGroup: string | number | undefined;
  nodeGroupMap.forEach((nodes, group) => {
    if (
      matchingGroup === undefined
      || nodes.length < (nodeGroupMap.get(matchingGroup)?.length ?? Number.POSITIVE_INFINITY)
    ) {
      matchingGroup = group;
    }
  });
  return matchingGroup;
}

export const selectHandler: SpwHandler = {
  regex:   /^select=(.+)/,
  handler: (sideEffects, choice) => {
    switch (choice) {
      case 'all': {
        sideEffects.nodesSelected.push(...getAllNodes());
        sideEffects.nodesIgnored.length = 0;
        break;
      }
      case 'none': {
        sideEffects.nodesSelected.length = 0;
        sideEffects.nodesIgnored.push(...getAllNodes());
        break;
      }
      case 'most': {
        const nodes  = getAllNodes();
        const groups = groupNodes(nodes);
        const index  = getLargestGroupIndex(groups);
        nodes.forEach(node => {
          const group           = getNodeGroup(node);
          const effectCollector = (group === index) ? sideEffects.nodesSelected : sideEffects.nodesIgnored;
          effectCollector.push(node);
        });
        break;
      }
      case 'least': {
        const nodes  = getAllNodes();
        const groups = groupNodes(nodes);
        const index  = getSmallestGroupIndex(groups);
        nodes.forEach(node => {
          const group           = getNodeGroup(node);
          const effectCollector = (group === index) ? sideEffects.nodesSelected : sideEffects.nodesIgnored;
          effectCollector.push(node);
        });
        break;
      }
      case 'clicked': {
        const nodes = getAllNodes();

        nodes.forEach(node => {
          if (CLICKED_NODES.includes(node)) {
            sideEffects.nodesSelected.push(node);
          } else {
            sideEffects.nodesIgnored.push(node);
          }
        });
        break;
      }
      case 'g':
      case 'group':
      case 'groups': {
        const nodes = getAllNodes();
        nodes.forEach(node => {
          if (node.kind === '__group') {
            sideEffects.nodesSelected.push(node);
          } else {
            sideEffects.nodesIgnored.push(node);
          }
        });
        break;
      }
      case 'heavy': {
        const nodes = getAllNodes();
        nodes.forEach(node => {
          if ((node.mass ?? 1) > 2) {
            sideEffects.nodesSelected.push(node);
          } else {
            sideEffects.nodesIgnored.push(node);
          }
        });
        break;
      }
      case 'light': {
        const nodes = getAllNodes();
        nodes.forEach(node => {
          if ((node.mass ?? 1) <= 1) {
            sideEffects.nodesSelected.push(node);
          } else {
            sideEffects.nodesIgnored.push(node);
          }
        });
        break;
      }
      case 'spinning': {
        const nodes = getAllNodes();
        nodes.forEach(node => {
          if (Math.abs(node.spin ?? 0) > 0.01) {
            sideEffects.nodesSelected.push(node);
          } else {
            sideEffects.nodesIgnored.push(node);
          }
        });
        break;
      }
      case 'pinned': {
        const nodes = getAllNodes();
        nodes.forEach(node => {
          if (node.fx != null || node.fy != null) {
            sideEffects.nodesSelected.push(node);
          } else {
            sideEffects.nodesIgnored.push(node);
          }
        });
        break;
      }
      case 'free': {
        const nodes = getAllNodes();
        nodes.forEach(node => {
          if (node.fx == null && node.fy == null) {
            sideEffects.nodesSelected.push(node);
          } else {
            sideEffects.nodesIgnored.push(node);
          }
        });
        break;
      }
      default: {
        const nodes = getAllNodes();
        nodes.forEach(node => {
          if (node.colorindex === +choice) {
            sideEffects.nodesSelected.push(node);
          } else {
            sideEffects.nodesIgnored.push(node);
          }
        });
      }
    }
  }
}
