import { drag, type D3DragEvent } from "d3";

import { CLICKED_NODES } from "../../../modes/spw/commands/clicked";
import { removeNodeEdges } from "../../edges/data/set";
import {
  reheatSimulationForInteraction,
  restoreSimulationAfterInteraction,
} from "../../forces";
import { getAllNodes } from "../data/selectors/multiple";
import { sortNodes } from "../data/sort";
import {
  cacheNode,
  cacheNodes,
} from "../data/store";
import { removeNodeFromCollection } from "../management/mutation";
import { logMainEvent } from "./log";
import { getSpwashiSuperpower } from "../../../spwashi/parameters";
import { reinitSpwashi, tickSpwashi } from "../../../spwashi/simulation-state";
import { isNodeSelected, getSelectedNodes, toggleNodeSelection } from "../../selection";
import { deriveMass } from "../data/normalize";
import { invalidateWellCache } from "../../../../ts/simulation/forces";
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
      if (url) {
        logMainEvent('hyperlink: ' + url);
        if (/^https?:\/\//i.test(url)) window.open(url, '_blank', 'noopener');
      }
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
      node.r = (node.r ?? 20) * (1 + 0.1 * intent);
      node.mass = deriveMass(node.r);
      invalidateWellCache();
      break;
    }
    case 'shrink': {
      node.r = Math.max(1, (node.r ?? 20) * (1 - 0.1 * intent));
      node.mass = deriveMass(node.r);
      invalidateWellCache();
      break;
    }
    case 'colorindex': {
      node.color = undefined;
      node.colorindex = (node.colorindex ?? 1) + intent;
      break;
    }
    case 'z': {
      node.z = (node.z ?? 0) + intent;
      sortNodes(getAllNodes());
      break;
    }
    case 'spin': {
      node.spin = (node.spin ?? 0) + intent * 0.1;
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

  // Alt+click toggles node selection
  if (!isKeyboardEvent(event) && event.altKey) {
    toggleNodeSelection(node);
    return;
  }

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
  let groupOffsets: Array<{ node: FactshiftSimulationNode; dx: number; dy: number }> = [];
  let dragPrev = { x: 0, y: 0 };
  let dragVx = 0, dragVy = 0;

  return drag<SVGCircleElement, FactshiftSimulationNode>()
      .on('start', (event: CircleDragEvent, node: FactshiftSimulationNode) => {
        reheatSimulationForInteraction();
        node.x = event.x;
        node.y = event.y;
        node.ondrag = node.callbacks?.ondrag || (() => {});
        dragPrev = { x: event.x, y: event.y };
        dragVx = 0;
        dragVy = 0;

        // if this node is part of a selection, capture group offsets
        if (isNodeSelected(node)) {
          groupOffsets = getSelectedNodes()
            .filter(n => n !== node)
            .map(n => ({
              node: n,
              dx: (n.x ?? 0) - event.x,
              dy: (n.y ?? 0) - event.y,
            }));
          // pin group members
          for (const { node: n } of groupOffsets) {
            n.fx = n.x;
            n.fy = n.y;
          }
        } else {
          groupOffsets = [];
        }
      })
      .on('drag', (event: CircleDragEvent, node: FactshiftSimulationNode) => {
        node.fx = event.x;
        node.fy = event.y;
        node.ondrag?.(event, node);

        // track velocity with EMA smoothing
        const rawVx = event.x - dragPrev.x;
        const rawVy = event.y - dragPrev.y;
        dragVx = 0.3 * rawVx + 0.7 * dragVx;
        dragVy = 0.3 * rawVy + 0.7 * dragVy;
        dragPrev = { x: event.x, y: event.y };

        // move group members in lockstep
        for (const { node: n, dx, dy } of groupOffsets) {
          n.fx = event.x + dx;
          n.fy = event.y + dy;
          n.x = n.fx;
          n.y = n.fy;
        }
      })
      .on('end', (_event: CircleDragEvent, node: FactshiftSimulationNode) => {
        const pinned = (_event.sourceEvent as MouseEvent | undefined)?.shiftKey;
        tickSpwashi();
        restoreSimulationAfterInteraction();
        delete node.ondrag;

        if (pinned) {
          // Shift held: keep fx/fy pinned (opt-in)
        } else {
          // Default: release and apply momentum
          node.fx = undefined;
          node.fy = undefined;
          node.vx = dragVx;
          node.vy = dragVy;
        }

        cacheNodes([
          node,
          ...groupOffsets.map(({ node: groupedNode }) => groupedNode),
        ]);
        for (const { node: n } of groupOffsets) {
          if (pinned) {
            // keep pinned
          } else {
            n.fx = undefined;
            n.fy = undefined;
            n.vx = dragVx;
            n.vy = dragVy;
          }
        }
        groupOffsets = [];
      });
}
