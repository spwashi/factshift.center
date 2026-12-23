import type { FactshiftSimulationNode } from "../../ts/types/global";
import { NODE_MANAGER } from "./nodes/nodes";
import { processNode } from "./nodes/data/process";
import { pushNode } from "./nodes/data/operate";
import { getNodeCollection } from "./nodes/management/collection";
import { removeNodeFromCollection } from "./nodes/management/mutation";
import { removeNodeEdges } from "./edges/data/set";
import { reinitSpwashi } from "../spwashi/simulation-state";
import { getSelectedNodes, clearSelection } from "./selection";

/** Create a node at (x, y) in simulation coordinates; one with no name is numbered. */
export function quickAddNode(x: number, y: number, name = '', wrap?: FactshiftSimulationNode['wrap'], image?: FactshiftSimulationNode['image']): FactshiftSimulationNode {
  const baseIndex = getNodeCollection().length;
  const node: FactshiftSimulationNode = {
    id: `sketch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    x,
    y,
    fx: x,
    fy: y,
    // A word written here was put here: a link drawn from it leaves it where it is.
    ...(name || image ? { placed: true } : {}),
    ...(wrap ? { wrap } : {}),
    ...(image ? { image: { ...image } } : {}),
  };
  const normalized = NODE_MANAGER.normalize(node, baseIndex);
  const processed = processNode(normalized, baseIndex);
  pushNode(processed);
  reinitSpwashi();
  return processed;
}

/** Delete all currently selected nodes and their edges. */
export function deleteSelectedNodes(): void {
  const selected = getSelectedNodes();
  if (selected.length === 0) return;

  clearSelection();
  for (const node of selected) {
    removeNodeEdges(node);
    removeNodeFromCollection(node);
  }
  reinitSpwashi();
}
