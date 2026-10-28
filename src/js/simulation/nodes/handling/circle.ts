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
import { markGestureFound, registerGestureKinds } from "../../../ui/gesture-found";
import { nodeLabel } from "../attr/label";
import { openVerbRing, releaseVerbRing, trackVerbRing, type NodeVerb } from "../verb-ring";
import type { FactshiftSimulationNode } from "../../../../ts/types/global";

// A node answers the same grammar as every surface: a tap runs the tool in
// hand, a hold opens the node's verbs in a ring around it (verb-ring.ts), and
// a drag places it, thrown on release.
const NODE_HOLD_MS = 420;
const NODE_SLOP = 8;
registerGestureKinds(['node:tap', 'node:hold', 'node:place']);
const heldNodes = new WeakSet<FactshiftSimulationNode>();

/** A verb from the ring, once, on this node. */
export function applyNodeVerb(node: FactshiftSimulationNode, verb: NodeVerb): void {
  if (verb === 'select') toggleNodeSelection(node);
  else handleSuperpowerAction(node, 1, verb);
  cacheNode(node);
}

function clientPoint(source: unknown): { x: number; y: number } | null {
  const event = source as (MouseEvent & TouchEvent) | undefined;
  const touch = event?.changedTouches?.[0] ?? event?.touches?.[0];
  if (touch) return { x: touch.clientX, y: touch.clientY };
  if (event && typeof event.clientX === 'number') return { x: event.clientX, y: event.clientY };
  return null;
}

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
  verb: string = getSpwashiSuperpower().name,
): void {
  switch (verb) {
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
  // The click that ends a hold is not a tap.
  if (heldNodes.has(node)) {
    heldNodes.delete(node);
    return;
  }
  CLICKED_NODES.push(node);
  logMainEvent('clicked: ' + node.id, JSON.stringify(node, null, 3));
  if (!isKeyboardEvent(event)) markGestureFound('node:tap');
  node.callbacks?.click?.(event, node);

  if (event.defaultPrevented) return;

  // Alt+click toggles node selection
  if (!isKeyboardEvent(event) && event.altKey) {
    toggleNodeSelection(node);
    return;
  }

  let intent = superpower.intent;

  // With no tool in hand, a tap opens the node's verbs around it, to be
  // tapped (the ring is the hold's, waiting); with a tool, the tap uses it.
  if (!superpower.name && (!isKeyboardEvent(event) || event.key === ' ')) {
    const group = (event.target as Element | null)?.closest?.('g.node-group');
    const box = group?.getBoundingClientRect();
    if (box) {
      openVerbRing(String(node.name ?? node.identity ?? 'node'), { x: box.left + box.width / 2, y: box.top + box.height / 2 }, (verb) => applyNodeVerb(node, verb), nodeLabel(node));
      if (isKeyboardEvent(event)) document.querySelector<HTMLButtonElement>('#verb-ring button')?.focus({ preventScroll: true });
    }
    return;
  }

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
  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  let dragStart = { x: 0, y: 0 };
  let moved = false;
  let dragGroup: Element | null = null;
  let ringOpen = false;

  return drag<SVGCircleElement, FactshiftSimulationNode>()
      .on('start', (event: CircleDragEvent, node: FactshiftSimulationNode) => {
        dragStart = { x: event.x, y: event.y };
        moved = false;
        const group = (event.sourceEvent?.target as Element | null)?.closest('g.node-group');
        dragGroup = group ?? null;
        ringOpen = false;
        const at = clientPoint(event.sourceEvent) ?? (() => {
          const box = group?.getBoundingClientRect();
          return box ? { x: box.left + box.width / 2, y: box.top + box.height / 2 } : { x: 0, y: 0 };
        })();
        clearTimeout(holdTimer);
        holdTimer = setTimeout(() => {
          if (moved) return;
          heldNodes.add(node);
          ringOpen = true;
          markGestureFound('node:hold');
          openVerbRing(String(node.name ?? node.identity ?? 'node'), at, (verb) => applyNodeVerb(node, verb), nodeLabel(node));
        }, NODE_HOLD_MS);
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
        // Held: the finger chooses a verb on the ring; the node stays put.
        if (ringOpen) {
          const at = clientPoint(event.sourceEvent);
          if (at) trackVerbRing(at.x, at.y);
          return;
        }
        if (!moved && Math.hypot(event.x - dragStart.x, event.y - dragStart.y) > NODE_SLOP) {
          moved = true;
          clearTimeout(holdTimer);
          dragGroup?.setAttribute('data-dragging', '');
        }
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
        clearTimeout(holdTimer);
        dragGroup?.removeAttribute('data-dragging');
        dragGroup = null;
        if (ringOpen) {
          ringOpen = false;
          const verb = releaseVerbRing();
          if (verb) {
            markGestureFound(`node:${verb}`);
            applyNodeVerb(node, verb);
          }
          restoreSimulationAfterInteraction();
          delete node.ondrag;
          return;
        }
        if (moved) markGestureFound('node:place');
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
