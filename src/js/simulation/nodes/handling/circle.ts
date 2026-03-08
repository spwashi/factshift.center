import { drag, type D3DragEvent } from "d3";

import { CLICKED_NODES } from "../../../modes/spw/commands/clicked";
import { removeNodeEdges } from "../../edges/data/set";
import { getAllNodes } from "../data/selectors/multiple";
import { sortNodes } from "../data/sort";
import { cacheNode } from "../data/store";
import { removeNodeFromCollection } from "../management/mutation";
import { logMainEvent } from "./log";
import { getSpwashiSuperpower } from "../../../spwashi/parameters";
import { reinitSpwashi, tickSpwashi } from "../../../spwashi/simulation-state";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

type CircleInteractionEvent = MouseEvent | KeyboardEvent;
type CircleDragEvent = D3DragEvent<SVGCircleElement, FactshiftSimulationNode, unknown>;

function isKeyboardEvent(
  event: CircleInteractionEvent,
): event is KeyboardEvent {
  return "key" in event;
}

function isUnsetNumber(value: number | null | undefined): boolean {
  return value == null || Number.isNaN(value);
}

function handleSuperpowerAction(
  node: FactshiftSimulationNode,
  intent: number,
): void {
  const superpower = getSpwashiSuperpower();
  switch (superpower.name) {
    case 'hyperlink': {
      const url = node.url || node.getUrl?.();
      node.url = url;
      if (url) logMainEvent('hyperlink: ' + url);
      break;
    }
    case 'prune': {
      removeNodeFromCollection(node);
      removeNodeEdges(node);
      reinitSpwashi();
      break;
    }
    case 'alert': {
      if (!node.md5) return;
      navigator.clipboard.writeText(String(node.md5)).then(() => alert(node.md5));
      break;
    }
    case 'grow': {
      node.r = (node.r ?? 0) + intent;
      break;
    }
    case 'shrink': {
      node.r = (node.r ?? 0) - intent;
      break;
    }
    case 'colorindex': {
      node.color = undefined;
      node.colorindex = (typeof node.colorindex === "number"
        ? node.colorindex
        : Number(node.colorindex) || 1) + intent;
      break;
    }
    case 'z': {
      node.z = (node.z ?? 0) + intent;
      sortNodes(getAllNodes());
      break;
    }
  }
}

export function handleCircleInteraction(
  event: CircleInteractionEvent,
  node: FactshiftSimulationNode,
): void {
  const superpower = getSpwashiSuperpower();
  CLICKED_NODES.push(node);
  logMainEvent('clicked: ' + node.id, JSON.stringify(node, null, 3));
  node.callbacks?.click?.(event, node);

  if (event.defaultPrevented) return;

  let intent = superpower.intent;

  if (isKeyboardEvent(event) && event.key === 'x') {
    node.fx = isUnsetNumber(node.fx) ? node.x : node.fx;
    return;
  }
  if (isKeyboardEvent(event) && event.key === 'y') {
    node.fy = isUnsetNumber(node.fy) ? node.y : node.fy;
    return;
  }
  if (event.shiftKey) {
    node.fx = node.fy = undefined;
    return;
  }
  if (isKeyboardEvent(event) && event.key && event.key !== ' ') return;

  handleSuperpowerAction(node, intent);
  cacheNode(node);
}

export function createCircleDragBehavior() {
  return drag<SVGCircleElement, FactshiftSimulationNode>()
      .on('start', (event: CircleDragEvent, node: FactshiftSimulationNode) => {
        node.x = event.x;
        node.y = event.y;
        node.ondrag = node.callbacks?.ondrag || (() => {});
      })
      .on('drag', (event: CircleDragEvent, node: FactshiftSimulationNode) => {
        node.fx = event.x;
        node.fy = event.y;
        node.ondrag?.(event, node);
      })
      .on('end', (_event: CircleDragEvent, node: FactshiftSimulationNode) => {
        tickSpwashi();
        delete node.ondrag;
        cacheNode(node);
      });
}
