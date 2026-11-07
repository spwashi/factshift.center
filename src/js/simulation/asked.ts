// Nodes a map or filter is showing as its answers, before the cast or the keep.
import type { FactshiftSimulationNode } from "../../ts/types/global";

const ids = new Set<string>();

export function setAsked(nodes: FactshiftSimulationNode[]): void {
  ids.clear();
  for (const node of nodes) {
    if (node.id !== undefined && node.id !== null && node.id !== "") ids.add(String(node.id));
  }
}

export function clearAsked(): void {
  ids.clear();
}

export function isAsked(node: FactshiftSimulationNode): boolean {
  return node.id !== undefined && node.id !== null && ids.has(String(node.id));
}

export function isCanvasNode(node: FactshiftSimulationNode): boolean {
  const id = String(node.id ?? "");
  const kind = String(node.kind ?? "").split(" + ");
  if (id.startsWith("anatomy:") || id.startsWith("workbench")) return false;
  if (kind.includes("anatomy") || kind.includes("__workbench-runtime")) return false;
  return true;
}
