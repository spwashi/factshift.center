import { getNodeCollection } from "../../management/collection";
import { getSpwashiSelectedNodes } from "../../../../spwashi/editor-state";
import type {
  FactshiftRect,
  FactshiftSimulationNode,
} from "../../../../../ts/types/global";

export function selectOppositeNodes(
  fn: (
    node: FactshiftSimulationNode,
    index: number,
    nodes: FactshiftSimulationNode[],
  ) => boolean,
): FactshiftSimulationNode[] {
  const nodes = getAllNodes();
  return nodes.filter((node, index) => !fn(node, index, nodes));
}

export function selectNodesInRect(
  rect: Pick<FactshiftRect, "x" | "y" | "width" | "height">,
): FactshiftSimulationNode[] {
  return getAllNodes().filter(node => {
    const x = node.x ?? 0;
    const y = node.y ?? 0;
    return x > rect.x && x < rect.x + (rect.width ?? 0) &&
           y > rect.y && y < rect.y + (rect.height ?? 0)
  });
}

export function getAllNodes(): FactshiftSimulationNode[] {
  return getNodeCollection();
}

export function getSelectedNodes(): FactshiftSimulationNode[] {
  return getSpwashiSelectedNodes();
}
