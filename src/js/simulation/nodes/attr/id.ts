import type { FactshiftSimulationNode } from "../../../../ts/types/global";

type NodeId = NonNullable<FactshiftSimulationNode["id"]>;

const idMap = new Map<NodeId, Set<FactshiftSimulationNode>>();

function getNodeRootId(
  node: Partial<FactshiftSimulationNode> = {},
  i = 0,
): string {
  if (node.identity) return node.identity;
  return `node:[${i}]`;
}

export function getNodeId(node: FactshiftSimulationNode, i: number): NodeId {
  const rootId = getNodeRootId(node, i);
  const set = idMap.get(rootId) || new Set<FactshiftSimulationNode>();
  if (!set.has(node)) {
    node.id = node.id ?? (rootId + (set.size ? '[' + set.size + ']' : ''));
    set.add(node);
  }
  node.id = node.id ?? rootId;
  idMap.set(node.id, set);
  return node.id;
}
