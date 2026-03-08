import { drag, type D3DragEvent } from "d3";

import { logMainEvent } from "./log";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

type TextDragEvent = D3DragEvent<SVGTextElement, FactshiftSimulationNode, unknown>;

function onTextDrag(event: TextDragEvent, node: FactshiftSimulationNode): void {
  node.text ??= {};
  node.text.fx = event.x;
  node.text.fy = event.y;
}

function onTextDragStart(
  _event: TextDragEvent,
  node: FactshiftSimulationNode,
): void {
  node.text ??= {};
  node.text.fx = node.text.fx || 0;
  node.text.fy = node.text.fy || 0;
  logMainEvent('clicked: ' + node.id, JSON.stringify(node, null, 3));
}

export function createTextDragBehavior() {
  return drag<SVGTextElement, FactshiftSimulationNode>()
      .on('start', onTextDragStart)
      .on('drag', onTextDrag)
      .on('end', () => {});
}
