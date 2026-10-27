import type { FactshiftSimulationNode } from "../../../../ts/types/global";

type NodeId = NonNullable<FactshiftSimulationNode["id"]>;
type NodeIdCounts = Map<string, number>;

function getNodeRootId(
  node: Partial<FactshiftSimulationNode> = {},
  i = 0,
): string {
  // A node that already has an id keeps it: links name nodes by id, and a
  // projection (the workbench stages) links ids that differ from identities.
  if (node.id !== undefined && node.id !== null && node.id !== '') return String(node.id);
  if (node.identity) return node.identity;
  return `node:[${i}]`;
}

export function getNodeId(node: FactshiftSimulationNode, i: number): NodeId {
  const existingId = node.id;
  if (existingId !== undefined && existingId !== null && existingId !== '') {
    return existingId;
  }

  return getNodeIdWithCounts(node, i, new Map());
}

export function getNodeIdWithCounts(
  node: FactshiftSimulationNode,
  i: number,
  counts: NodeIdCounts,
): NodeId {
  const rootId = getNodeRootId(node, i);
  const seen = counts.get(rootId) ?? 0;
  counts.set(rootId, seen + 1);
  return seen === 0 ? rootId : `${rootId}[${seen}]`;
}
