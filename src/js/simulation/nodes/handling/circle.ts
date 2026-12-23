import { clearLineUp, lineUp } from "./line-up";
import { elbowRoom } from "../attr/paper";
import { keepPictureSize, pictureSide, sizePicture } from "../data/pictures";
import { redrawHeldLine } from "../../../modes/spw/held-line";
import { gapTo } from "../ui/paper";
import { isHandLively } from "../hand-feel";
import { MARK_REACH, lightSpike, setDown, showSpikes } from "../../../ui/stage-marks";
import { markNear } from "../../../../ts/simulation/stage-mark";
import { launch } from "../../../../ts/simulation/motion";
import { stageNow, warmForSelection } from "../../../../ts/simulation/forces";
import { identityOf, pinWord } from "../../../modes/spw/identity-pins";
import { ensureSpwashiInterface } from "../../../spwashi/interface";
import { actOperatorOnce, playOperatorOnce } from "../operator-tap";
import { openSiteOnTap, sayTapToOpen } from "../site-nodes";
import { applyLineVerb, isRuleTerm, lineVerbsFor, previewRuleTerm, stepRuleTerm } from "../line-verbs";
import { getDragMode, linksNodesOnDrop } from "../drag-mode";
import { offerTie } from "../link-confirm";
import { dropFreeIntoLine, dropFreeOnWord, freeTargetKind, isFreeForLine } from "../free-drop";
import { getTapMode } from "../tap-mode";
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
  cacheNodesNow,
} from "../data/store";
import { removeNodeFromCollection } from "../management/mutation";
import { logMainEvent } from "./log";
import { getSpwashiSuperpower } from "../../../spwashi/parameters";
import { getSpwashiSimulation, getSpwashiSimulationState, reinitSpwashi, tickSpwashi } from "../../../spwashi/simulation-state";
import { cancelRuntimeCard, closeRuntimeCard, runtimeCardAfterTap } from "../../../modes/spw/runtime-card";
import { segmentsOf } from "../../../modes/spw/line-anatomy";
import { isNodeSelected, getSelectedNodes, setSelection, toggleNodeSelection } from "../../selection";
import { deriveMass } from "../data/normalize";
import { clearCarried, invalidateWellCache, reheatForThrow, restLine, setCarried } from "../../../../ts/simulation/forces";
import { markGestureFound, registerGestureKinds } from "../../../ui/gesture-found";
import { nodeLabel } from "../attr/label";
import { NODE_VERBS, closeVerbRing, openVerbRing, reachPastRing, releaseVerbRing, sayAmount, trackVerbRing, type NodeVerb } from "../verb-ring";
import { renameNode } from "../../editable-node";
import { dropIntoLine, leanSeat } from "../anatomy-drop";
import { draftAt, dropDraft, setDraft } from "../type-draft";
import { isPinching, pinchAteClick } from "../../pinch";
import { canEnter, enterNode } from "../../../modes/spw/frame-page";
import { hideTether, showTether } from "../home-tether";
import { sayNearHandle } from "../../../ui/handle-said";

import { refreshKeystrokeStates } from "../../../ui/keystroke-states";
import { appendLinks, getLinkCollection, setLinkCollection } from "../../edges/management/index";
import type { FactshiftSimulationLink, FactshiftSimulationNode } from "../../../../ts/types/global";

// A node answers the same grammar as every surface: a tap runs the tool in
// hand, a hold opens the node's verbs in a ring around it (verb-ring.ts), and
// a drag places it, thrown on release.
const NODE_HOLD_MS = 420;
const NODE_SLOP = 8;
// A release faster than this (canvas units per move, smoothed) throws the
// node: it rejoins the physics and goes home. Slower, it stays where it was
// put. A finger that rested this long before lifting threw nothing: no move
// comes to say it stopped.
const THROW_SPEED = 8;
const REST_MS = 90;
// Grow and shrink from the ring take an amount: one step (10%) at the ring,
// and one more for each this many pixels past it. The radius stays within a
// pinch's bounds.
const AMOUNT_STEP = 24;
const MIN_R = 6;
const MAX_R = 160;
registerGestureKinds(['node:tap', 'node:hold', 'node:place', 'node:throw', 'node:link']);
const heldNodes = new WeakSet<FactshiftSimulationNode>();

/** Whether two nodes already share a link, in either direction. */
/**
 * The link a hand drew between two nodes, if there is one. Only drawn links:
 * the held line's own links come from the line, and a drop never takes them
 * away.
 */
function linkBetween(a: FactshiftSimulationNode, b: FactshiftSimulationNode): FactshiftSimulationLink | undefined {
  const idOf = (end: unknown) => (end && typeof end === 'object' ? (end as FactshiftSimulationNode).id : end);
  return getLinkCollection().find((link) => {
    if (link.kind !== 'drawn') return false;
    const s = idOf(link.source);
    const t = idOf(link.target);
    return (s === a.id && t === b.id) || (s === b.id && t === a.id);
  });
}

/**
 * Drop a node on another to link them; the whole selection links when the
 * dragged node is in it. A drop on a node it is already linked to unlinks.
 */
export function linkByDrop(sources: FactshiftSimulationNode[], target: FactshiftSimulationNode): void {
  const from = sources.filter((source) => source !== target);
  if (!from.length) return;
  const unlink = from.every((source) => linkBetween(source, target));
  if (unlink) {
    const gone = new Set(from.map((source) => linkBetween(source, target)));
    setLinkCollection(getLinkCollection().filter((link) => !gone.has(link)));
    logMainEvent(`unlinked ${from.length} from ${target.id}`);
  } else {
    // The live nodes, not their ids: the link force holds this array and
    // ticks before the reinit below resolves it (setLinkForce re-resolves
    // every end by id, so an end left from an older set is mended there).
    appendLinks(...from
      .filter((source) => !linkBetween(source, target))
      .map((source) => ({ source, target, strength: 0.1, kind: 'drawn', colorindex: 3 } as FactshiftSimulationLink)));
    logMainEvent(`linked ${from.length} to ${target.id}`);
  }
  markGestureFound('node:link');
  reinitSpwashi();
}

function linkPairs(pairs: Iterable<readonly [FactshiftSimulationNode, FactshiftSimulationNode]>): void {
  for (const [source, target] of pairs) {
    if (!linkBetween(source, target)) {
      appendLinks({ source, target, strength: 0.1, kind: 'drawn', colorindex: 3 });
    }
  }
  reinitSpwashi();
}

/** Link nodes one to the next, in the order given (a selection's order). */
export function linkInARow(nodes: FactshiftSimulationNode[]): void {
  linkPairs(nodes.slice(1).map((node, index) => [nodes[index], node] as const));
}

/** Link each pair in a selection and restart the simulation once for the batch. */
export function linkEachOther(nodes: FactshiftSimulationNode[]): void {
  function* pairs() {
    for (let first = 0; first < nodes.length; first += 1) {
      for (let second = first + 1; second < nodes.length; second += 1) {
        yield [nodes[first], nodes[second]] as const;
      }
    }
  }
  linkPairs(pairs());
}

/** A verb from the ring, once, on this node. */
export function applyNodeVerb(node: FactshiftSimulationNode, verb: NodeVerb): void {
  if (applyLineVerb(node, verb)) {
    refreshKeystrokeStates();
    return;
  }
  if (verb === 'rename') {
    renameNode(node);
    refreshKeystrokeStates();
    return;
  }
  if (verb === 'select') toggleNodeSelection(node);
  else if (verb === 'link-selection') {
    const count = getSelectedNodes().length;
    linkByDrop(getSelectedNodes(), node);
    sayNearHandle(`linked ${count} to ${node.name ?? 'it'}`);
  } else if (verb === 'link') linkFromRing(node);
  else {
    handleSuperpowerAction(node, 1, verb);
    // Apply visual & physical effect immediately (grow/shrink/color/z/spin) instead of waiting for a drag.
    if (verb !== 'prune') {
      paintAndWarmNodeEffect(verb === 'grow' || verb === 'shrink' || verb === 'spin');
    }
  }
  cacheNode(node);
  refreshKeystrokeStates();
}

/**
 * A link in two taps: the node it starts from is armed (by the ring's link or
 * the menu's "link to…"), and the next node tapped is linked to it. Tapping
 * the same node, or empty canvas, lets it go. While armed, the body carries
 * data-linking, so the stage shows the next tap will link.
 */
let linkFrom: unknown = null;
export const isLinkArmed = (): boolean => linkFrom !== null;
export function armLink(node: FactshiftSimulationNode): void {
  linkFrom = node.id;
  document.body.dataset.linking = String(node.name ?? '');
  if (!isNodeSelected(node)) toggleNodeSelection(node);
  sayNearHandle(`tap a node to link ${node.name ?? 'this'} to it`);
}
export function disarmLink(say = false): void {
  if (linkFrom === null) return;
  linkFrom = null;
  delete document.body.dataset.linking;
  if (say) sayNearHandle('link let go');
}
/** The second tap of a link: true when the tap was the link's (made, or let go). */
function finishLink(node: FactshiftSimulationNode): boolean {
  if (linkFrom === null) return false;
  const from = getAllNodes().find(candidate => candidate.id === linkFrom);
  disarmLink();
  if (!from || from.id === node.id) {
    sayNearHandle('link let go');
    return true;
  }
  linkInARow([from, node]);
  sayNearHandle(`linked ${from.name ?? 'it'} to ${node.name ?? 'this'}`);
  return true;
}

/**
 * The ring's link: a node of the selection links the selection in a row, in
 * the order it was selected; a node alone is armed, and the next node tapped
 * is linked to it.
 */
function linkFromRing(node: FactshiftSimulationNode): void {
  const selection = getSelectedNodes();
  if (selection.length >= 2 && isNodeSelected(node)) {
    linkInARow(selection);
    sayNearHandle(`linked ${selection.length} in a row`);
    return;
  }
  armLink(node);
}

/**
 * A node's ring: its verbs. ← links: the selection in a row when this node is
 * part of it, the selection to this node when it is not, and with nothing
 * selected, this node to the ones chosen next. The name at the center primes
 * Spw with itself.
 */
function openNodeRing(node: FactshiftSimulationNode, at: { x: number; y: number }): void {
  const selected = getSelectedNodes().length;
  const toThis = selected > 0 && !isNodeSelected(node);
  const list = NODE_VERBS.map(entry => {
    if (entry.verb === 'spin') return { ...entry, verb: 'rename' as NodeVerb, label: 'rename' };
    if (entry.verb !== 'link') return entry;
    return toThis ? { ...entry, verb: 'link-selection' as NodeVerb, label: `link ${selected} here` }
      : selected >= 2 ? { ...entry, label: `link ${selected}` }
      : entry;
  });
  const name = String(node.name ?? node.identity ?? 'node');
  // A node of the held line takes the line's verbs, in the same directions (line-verbs.ts).
  const own = lineVerbsFor(node);
  openVerbRing<string>(name, at, (verb) => applyNodeVerb(node, verb as NodeVerb), nodeLabel(node), {
    list: own ?? list,
    onName: () => renameNode(node),
  });
}

// Two taps on one node within this window rename it.
const DOUBLE_TAP_MS = 320;
// A drag is not a tap. The click that follows a move would select or deselect.
let skipTap: FactshiftSimulationNode | null = null;

/** A touch event: the drag came from a finger, not a mouse. */
function fromFinger(event: Event | null | undefined): boolean {
  if (!event) return false;
  if ("pointerType" in event && (event as PointerEvent).pointerType === "touch") return true;
  return "changedTouches" in event;
}

/** A finger builds a selection; a mouse tap takes the node alone unless Shift or Alt is held. */
function addsToSelection(event: MouseEvent): boolean {
  if (event.shiftKey || event.altKey || event.metaKey) return true;
  if ((event as PointerEvent).pointerType === 'touch') return true;
  const caps = (event as MouseEvent & { sourceCapabilities?: { firesTouchEvents?: boolean } }).sourceCapabilities;
  return Boolean(caps?.firesTouchEvents);
}
// Node objects are rebuilt on a reinit, so the two taps are matched by id.
let lastTap: { id: unknown; time: number } = { id: null, time: 0 };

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

/** Repaint immediately after a node effect and gently warm physics when size/spin/mass changed. */
function paintAndWarmNodeEffect(warmPhysics: boolean): void {
  getSpwashiSimulationState().internalTicker?.();
  if (!warmPhysics) return;
  try {
    const simulation = getSpwashiSimulation();
    const collide = simulation.force('collide') as { initialize?: (nodes: FactshiftSimulationNode[]) => void } | undefined;
    collide?.initialize?.(simulation.nodes());
    simulation.alpha(Math.max(simulation.alpha(), 0.16)).restart();
  } catch {
    // Headless or not yet initialized.
  }
}

/** Make a node's picture this many times as tall, and the line round it with it. False when it has none. */
function growPicture(node: FactshiftSimulationNode, by: number): boolean {
  const side = pictureSide(node);
  if (side === null) return false;
  sizePicture(node, side * by);
  node.collisionRadius = elbowRoom(node);
  if (keepPictureSize(node)) redrawHeldLine();
  return true;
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
      if (growPicture(node, 1 + 0.1 * intent)) break;
      node.r = Math.min(MAX_R, (node.r ?? 20) * (1 + 0.1 * intent));
      node.collisionRadius = elbowRoom(node);
      node.mass = deriveMass(node.r);
      invalidateWellCache();
      break;
    }
    case 'shrink': {
      if (growPicture(node, 1 - 0.1 * intent)) break;
      node.r = Math.max(MIN_R, (node.r ?? 20) * (1 - 0.1 * intent));
      node.collisionRadius = elbowRoom(node);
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
  playOperatorOnce(node);
  node.callbacks?.click?.(event, node);

  if (event.defaultPrevented) return;
  // The click a pinch leaves behind is not a tap, and it does not open the card.
  if (!isKeyboardEvent(event) && pinchAteClick()) {
    cancelRuntimeCard();
    closeRuntimeCard();
    return;
  }
  // The click a drag leaves behind is not a tap. Any later tap is.
  if (skipTap) {
    const dragged = skipTap;
    skipTap = null;
    if (dragged === node) return;
  }

  // The second tap of a link in two taps.
  if ((!isKeyboardEvent(event) || event.key === ' ') && finishLink(node)) {
    refreshKeystrokeStates();
    return;
  }

  // Alt+click toggles node selection
  if (!isKeyboardEvent(event) && event.altKey) {
    toggleNodeSelection(node);
    return;
  }

  let intent = superpower.intent;

  // With no tool in hand, a tap takes the node. A mouse tap takes it alone
  // (Shift, Alt, or ⌘ adds it; a tap on the one already in hand lets it go).
  // A finger adds, since it has no shift key, and a tap on empty canvas clears.
  // A hold opens the node's verbs; a tool in hand makes the tap use it.
  if (!superpower.name && (!isKeyboardEvent(event) || event.key === ' ')) {
    // In names (tap-mode.ts), a tap opens the node's title at once.
    if (getTapMode() === 'names') {
      cancelRuntimeCard();
      renameNode(node, { walk: true });
      return;
    }
    const now = performance.now();
    if (!isKeyboardEvent(event) && lastTap.id === node.id && now - lastTap.time < DOUBLE_TAP_MS) {
      // A double-tap renames: undo the first tap's selection, then name it.
      lastTap = { id: null, time: 0 };
      cancelRuntimeCard();
      toggleNodeSelection(node);
      renameNode(node);
      refreshKeystrokeStates();
      return;
    }
    lastTap = { id: node.id, time: now };
    // Already the only node in hand and it names a site: the tap opens the site (site-nodes.ts).
    if (openSiteOnTap(node)) {
      cancelRuntimeCard();
      closeRuntimeCard();
      return;
    }
    // Already the only node in hand, and it can be a page: the tap opens it.
    if (canEnter(node) && isNodeSelected(node) && getSelectedNodes().length === 1) {
      cancelRuntimeCard();
      closeRuntimeCard();
      enterNode(node);
      return;
    }
    const adding = isKeyboardEvent(event)
      ? event.shiftKey || event.altKey || event.metaKey
      : addsToSelection(event);
    if (adding) toggleNodeSelection(node);
    else if (isNodeSelected(node) && getSelectedNodes().length === 1) toggleNodeSelection(node);
    else setSelection([node]);
    // A marked node does what its operator says (operator-tap.ts); a site's node says it opens.
    actOperatorOnce(node);
    sayTapToOpen(node);
    // Selected alone, a node of the held line says what the runtime made of it.
    const tapped = (event.target as Element | null)?.closest?.('g.node-group')?.getBoundingClientRect();
    if (tapped && !isKeyboardEvent(event)) runtimeCardAfterTap(node, { x: tapped.left + tapped.width / 2, y: tapped.top });
    refreshKeystrokeStates();
    return;
  }

  if (isKeyboardEvent(event) && event.key === 'x') {
    node.fx = isUnsetNumber(node.fx) ? node.x : node.fx;
    paintAndWarmNodeEffect(false);
    return;
  }
  if (isKeyboardEvent(event) && event.key === 'y') {
    node.fy = isUnsetNumber(node.fy) ? node.y : node.fy;
    paintAndWarmNodeEffect(false);
    return;
  }
  if (event.shiftKey) {
    node.fx = node.fy = undefined;
    node.placed = false;
    paintAndWarmNodeEffect(true);
    return;
  }
  if (isKeyboardEvent(event) && event.key && event.key !== ' ') return;

  handleSuperpowerAction(node, intent);
  cacheNode(node);
  if (superpower.name && superpower.name !== 'prune' && superpower.name !== 'hyperlink' && superpower.name !== 'alert') {
    paintAndWarmNodeEffect(superpower.name === 'grow' || superpower.name === 'shrink' || superpower.name === 'spin');
  }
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
  let linkGroup: SVGGElement | null = null;
  // The seat a release would take along an ordered body. It leaves when the
  // hand leaves, and the line changes only on that release (anatomy-drop.ts).
  let leaned: SVGGElement | null = null;
  const leanToward = (id: string | null): void => {
    const next = id ? document.querySelector<SVGGElement>(`g.node-group[data-node-id="${CSS.escape(id)}"]`) : null;
    if (leaned === next) return;
    leaned?.removeAttribute('data-line-lean');
    leaned = next;
    next?.setAttribute('data-line-lean', 'slot');
  };
  let startedAt = { x: 0, y: 0 };
  let lastDragAt = 0;
  let ringBaseR = 0;
  // And how tall its picture was drawn, when it has one.
  let ringBaseSide: number | null = null;
  // Whether the ring's grow or shrink has changed the node's size, so letting
  // go elsewhere puts the size back; nothing else does.
  let ringResized = false;
  // On a term of a rule in hand, the reach past the ring is how many notches its value steps.
  let ringNotches = 1;

  return drag<SVGCircleElement, FactshiftSimulationNode>()
      .on('start', (event: CircleDragEvent, node: FactshiftSimulationNode) => {
        dragStart = { x: event.x, y: event.y };
        startedAt = { x: node.x ?? event.x, y: node.y ?? event.y };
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
          // A second finger makes this a pinch (pinch.ts), not a hold.
          if (moved || isPinching()) return;
          heldNodes.add(node);
          ringOpen = true;
          ringBaseR = node.r ?? 20;
          ringBaseSide = pictureSide(node);
          ringResized = false;
          markGestureFound('node:hold');
          openNodeRing(node, at);
          // Held, a node shows what holds it: the line to its home.
          showTether(node);
        }, NODE_HOLD_MS);
        // A tap holds still: the canvas warms once the node has actually moved.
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
          // Nearest first, so what trails strings out from the node in hand.
          groupOffsets.sort((a, b) => Math.hypot(a.dx, a.dy) - Math.hypot(b.dx, b.dy));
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
        // Two fingers: the node is being resized (pinch.ts), not moved; a ring
        // opened before the second finger came is put away, the pinch's size kept.
        if (isPinching()) {
          clearTimeout(holdTimer);
          if (ringOpen) {
            ringOpen = false;
            ringResized = false;
            closeVerbRing();
            heldNodes.delete(node);
          }
          return;
        }
        // Held: the finger chooses a verb on the ring; the node stays put.
        if (ringOpen) {
          const at = clientPoint(event.sourceEvent);
          if (!at) return;
          const verb = trackVerbRing(at.x, at.y);
          // Grow and shrink take more the farther past the ring, live.
          if ((verb === 'grow' || verb === 'shrink') && isRuleTerm(node)) {
            ringNotches = Math.max(1, Math.round(1 + reachPastRing(at.x, at.y) / AMOUNT_STEP));
            sayAmount(verb, previewRuleTerm(node, verb === 'grow' ? 1 : -1, ringNotches));
          } else if (verb === 'grow' || verb === 'shrink') {
            const steps = 1 + reachPastRing(at.x, at.y) / AMOUNT_STEP;
            const factor = verb === 'grow' ? 1 + 0.1 * steps : Math.max(0.1, 1 - 0.1 * steps);
            if (ringBaseSide === null) node.r = Math.min(MAX_R, Math.max(MIN_R, ringBaseR * factor));
            else sizePicture(node, ringBaseSide * factor);
            node.collisionRadius = elbowRoom(node);
            ringResized = true;
            sayAmount(verb, `×${(ringBaseSide === null ? (node.r ?? ringBaseR) / ringBaseR : pictureSide(node)! / ringBaseSide).toFixed(1)}`);
            getSpwashiSimulationState().internalTicker?.();
          } else {
            if (ringResized) {
              node.r = ringBaseR;
              if (ringBaseSide !== null) sizePicture(node, ringBaseSide);
              node.collisionRadius = elbowRoom(node);
              getSpwashiSimulationState().internalTicker?.();
            }
            ringResized = false;
            sayAmount('', '');
          }
          return;
        }
        if (!moved && Math.hypot(event.x - dragStart.x, event.y - dragStart.y) > NODE_SLOP) {
          moved = true;
          clearTimeout(holdTimer);
          // The node in hand is the selection. One already chosen brings the rest.
          if (!isNodeSelected(node)) setSelection([node]);
          reheatSimulationForInteraction();
          if (isHandLively()) showSpikes(true);
          dragGroup?.setAttribute('data-dragging', '');
          // A top-level part, scene or concept in hand potentiates the slots
          // its line has not filled: they show, to be dropped into.
          if (getDragMode() === 'forms' && ((/^(part\d+|scene|concept)$/.test(segmentsOf(node.id).join(':')) && String(node.id).startsWith('anatomy:')) || isFreeForLine(node))) {
            document.body.dataset.lineDrag = '';
          }
          // In hand: it neither repels nor shoves what it is brought to.
          setCarried([node, ...groupOffsets.map(({ node: n }) => n)]);
        }
        node.fx = event.x;
        node.fy = event.y;
        // On a page of type the body it is over opens for it (type-draft.ts), and off them all it lines up with
        // the words it is near (line-up.ts). Shift holds it free.
        const isFree = !moved || groupOffsets.length || (event.sourceEvent as MouseEvent | undefined)?.shiftKey;
        if (isFree) dropDraft();
        const isTaken = !isFree && draftAt(node, { x: event.x, y: event.y });
        if (isFree) clearLineUp();
        else if (!isTaken) lineUp(node, getAllNodes(), each => each.rides?.on === String(node.id));
        node.ondrag?.(event, node);

        // Near another node: it is ringed, and letting go links to it. The
        // catch is the node's own body, plus a few pixels, nearest first.
        // A wider catch turned a move into a link. Nodes moving with this
        // one (its selection) are not targets. A finger, until someone
        // chooses otherwise, arranges: joining two nodes is the two-tap.
        const point = !isTaken && linksNodesOnDrop(fromFinger(event.sourceEvent)) ? clientPoint(event.sourceEvent) : null;
        let under: SVGGElement | null = null;
        if (point) {
          const carried = isNodeSelected(node);
          // Parts of one container are not link targets. The seat a release
          // would take along an ordered body is marked below.
          const container = /^(.*):part\d+$/.exec(String(node.id ?? ''))?.[1];
          let nearest = Infinity;
          for (const g of document.querySelectorAll<SVGGElement>('g.node-group')) {
            if (g === dragGroup || (carried && g.classList.contains('selected'))) continue;
            // Over the word it stands on, a mark's tab is only going back.
            if (node.rides && g.getAttribute('data-node-id') === node.rides.on) continue;
            const gap = gapTo(g, point);
            if (gap === null) continue;
            // A part dropped on another part of its own body takes its place
            // (a reorder), never a link: siblings are not targets. The ring's
            // link verb or "linked in a row" links them.
            const sibling = container && /^(.*):part\d+$/.exec(g.getAttribute('data-node-id') ?? '')?.[1] === container;
            if (sibling) continue;
            if (gap < 6 && gap < nearest) {
              nearest = gap;
              under = g;
            }
          }
        }
        // Inside an ordered body, the nearest seat wears the lean. A collision
        // with a sibling does not write; the release does, through dropIntoLine.
        leanToward(moved && point && getDragMode() === 'forms' ? leanSeat(node, { x: event.x, y: event.y }) : null);

        if (under !== linkGroup) {
          linkGroup?.removeAttribute('data-link-target');
          linkGroup = under;
          if (linkGroup) {
            // The ring says what letting go will do: link, or unlink.
            const targetNode = getAllNodes().find(each => String(each.id) === linkGroup?.getAttribute('data-node-id'));
            const sources = isNodeSelected(node) ? getSelectedNodes() : [node];
            const unlink = Boolean(targetNode && sources.filter(source => source !== targetNode).every(source => linkBetween(source, targetNode)));
            linkGroup.setAttribute('data-link-target', unlink ? 'unlink' : 'link');
            // A free node over a word of the line goes into its [mode] (free-drop.ts).
            const into = getDragMode() === 'forms' ? freeTargetKind(node, linkGroup) : null;
            if (into) linkGroup.setAttribute('data-link-target', into);
            const who = sources.length > 1 ? `${sources.length} nodes` : String(node.name ?? 'it');
            const there = String(targetNode?.name ?? 'it');
            sayNearHandle(into ? `let go to put ${who} into the line` : unlink ? `let go to unlink ${who} from ${there}` : `let go to link ${who} to ${there}`);
          }
        }

        // track velocity with EMA smoothing
        const rawVx = event.x - dragPrev.x;
        const rawVy = event.y - dragPrev.y;
        dragVx = 0.3 * rawVx + 0.7 * dragVx;
        dragVy = 0.3 * rawVy + 0.7 * dragVy;
        dragPrev = { x: event.x, y: event.y };
        lastDragAt = performance.now();
        if (moved) showTether(node, Math.hypot(dragVx, dragVy) >= THROW_SPEED);

        // A lively hand leans the node into its speed, and shows the mark a release would land on.
        if (moved && isHandLively()) {
          const speed = Math.hypot(dragVx, dragVy);
          const stretch = Math.min(0.2, speed / 110);
          const turn = Math.atan2(dragVy, dragVx);
          const body = dragGroup?.querySelector<SVGGElement>('g.node-shape');
          if (body) body.style.transform = `rotate(${turn}rad) scale(${1 + stretch}, ${1 - stretch * 0.7}) rotate(${-turn}rad)`;
          lightSpike(markNear(event.x, event.y, stageNow(), MARK_REACH)?.name ?? '');
        }

        // The rest of the selection: in lockstep, or with a lively hand each a little behind the last.
        const trailing = isHandLively();
        groupOffsets.forEach(({ node: n, dx, dy }, index) => {
          if (trailing) {
            n.carry = { x: event.x + dx, y: event.y + dy, k: Math.max(0.14, 0.5 - index * 0.04) };
            return;
          }
          n.fx = event.x + dx;
          n.fy = event.y + dy;
          n.x = n.fx;
          n.y = n.fy;
        });
      })
      .on('end', (_event: CircleDragEvent, node: FactshiftSimulationNode) => {
        clearTimeout(holdTimer);
        if (moved) {
          skipTap = node;
          // The click follows this mouseup. If none does, the next tap still counts.
          setTimeout(() => { if (skipTap === node) skipTap = null; }, 0);
        }
        leanToward(null);
        clearLineUp();
        hideTether();
        clearCarried();
        showSpikes(false);
        const body = dragGroup?.querySelector<SVGGElement>('g.node-shape');
        if (body) body.style.transform = '';
        // What was trailing arrives: a release lands the whole selection where it was going.
        for (const { node: n } of groupOffsets) {
          if (!n.carry) continue;
          n.fx = n.x = n.carry.x;
          n.fy = n.y = n.carry.y;
          delete n.carry;
        }
        delete document.body.dataset.lineDrag;
        dragGroup?.removeAttribute('data-dragging');
        dragGroup = null;
        if (ringOpen) {
          ringOpen = false;
          const verb = releaseVerbRing() as NodeVerb | '';
          if ((verb === 'grow' || verb === 'shrink') && isRuleTerm(node)) {
            // A term of a rule in hand: its value steps, and the line it reads is read again.
            markGestureFound(`node:${verb}`);
            stepRuleTerm(node, verb === 'grow' ? 1 : -1, ringNotches);
            ringNotches = 1;
          } else if (verb === 'grow' || verb === 'shrink') {
            // Already at the size the reach gave it.
            markGestureFound(`node:${verb}`);
            node.collisionRadius = elbowRoom(node);
            node.mass = deriveMass(node.r ?? 20);
            invalidateWellCache();
            // The reinit builds its nodes from the cache: keep the size first.
            cacheNodesNow();
            // A line lays itself out again round a picture that has changed its size.
            if (keepPictureSize(node)) redrawHeldLine();
            else reinitSpwashi();
          } else {
            if (ringResized) {
              node.r = ringBaseR;
              if (ringBaseSide !== null) sizePicture(node, ringBaseSide);
            }
            ringResized = false;
            if (verb) {
              markGestureFound(`node:${verb}`);
              applyNodeVerb(node, verb);
            }
          }
          restoreSimulationAfterInteraction();
          delete node.ondrag;
          return;
        }
        const targetId = linkGroup?.getAttribute('data-node-id');
        linkGroup?.removeAttribute('data-link-target');
        linkGroup = null;
        const target = targetId ? getAllNodes().find((each) => String(each.id) === targetId) : undefined;
        if (moved && target && getDragMode() === 'forms' && dropFreeOnWord(node, target)) {
          restoreSimulationAfterInteraction();
          delete node.ondrag;
          return;
        }
        if (moved && target) {
          const sources = isNodeSelected(node) ? getSelectedNodes() : [node];
          // A link is drawn, not a move: the dragged node springs back, and
          // a node that was placed stays placed where it was.
          node.x = startedAt.x;
          node.y = startedAt.y;
          node.vx = 0;
          node.vy = 0;
          node.fx = node.placed ? startedAt.x : undefined;
          node.fy = node.placed ? startedAt.y : undefined;
          for (const { node: n, dx, dy } of groupOffsets) {
            n.x = startedAt.x + dx + (dragStart.x - startedAt.x);
            n.y = startedAt.y + dy + (dragStart.y - startedAt.y);
            n.fx = n.placed ? n.x : undefined;
            n.fy = n.placed ? n.y : undefined;
          }
          restoreSimulationAfterInteraction();
          delete node.ondrag;
          if (!offerTie(sources, target)) linkByDrop(sources, target);
          return;
        }
        // Let go slowly, a node stays where it was put (and what it carried
        // with it); thrown, it rejoins the physics and goes home (homes.ts).
        // Shift keeps it whatever the speed. Not moved, it is as it was.
        const rested = performance.now() - lastDragAt > REST_MS;
        const shift = (_event.sourceEvent as MouseEvent | undefined)?.shiftKey;
        const thrown = moved && !shift && !rested && Math.hypot(dragVx, dragVy) >= THROW_SPEED;
        // Where a page of type had opened for it, the line is written that way; in its own place it goes back to its seat.
        if (thrown) dropDraft();
        const landed = moved ? setDraft(node) : null;
        if (landed) {
          if (landed === 'home') restLine();
          restoreSimulationAfterInteraction();
          delete node.ondrag;
          cacheNodesNow();
          return;
        }
        // Let go inside one of its expression's containers, a node of the held
        // line changes the line (anatomy-drop.ts).
        if (moved && getDragMode() === 'forms' && dropIntoLine(node, { x: _event.x, y: _event.y })) {
          restoreSimulationAfterInteraction();
          delete node.ondrag;
          return;
        }
        // A free node let go in a body, a scene or a concept joins the line there; one thrown across it is only passing.
        if (moved && !thrown && getDragMode() === 'forms' && dropFreeIntoLine(node, { x: _event.x, y: _event.y })) {
          restoreSimulationAfterInteraction();
          delete node.ondrag;
          return;
        }
        if (moved) markGestureFound('node:place');
        if (thrown) markGestureFound('node:throw');
        tickSpwashi();
        restoreSimulationAfterInteraction();
        delete node.ondrag;

        const carried = [node, ...groupOffsets.map(({ node: groupedNode }) => groupedNode)];
        for (const each of carried) {
          // A mark's tab goes back to its word (riding.ts).
          if (!moved || each.rides) {
            if (!each.placed) each.fx = each.fy = undefined;
          } else if (thrown) {
            each.placed = false;
            each.fx = undefined;
            each.fy = undefined;
            each.vx = dragVx;
            each.vy = dragVy;
            if (isHandLively()) launch(each, dragVx, dragVy);
          } else {
            each.placed = true;
            each.fx = each.x = each.fx ?? each.x;
            each.fy = each.y = each.fy ?? each.y;
            // A pinned word goes where its node was put, in every line that says it.
            if (each.wordPin) {
              const { width = window.innerWidth, height = window.innerHeight } = ensureSpwashiInterface().parameters;
              pinWord(identityOf(each.name), each.fx ?? 0, each.fy ?? 0, width, height);
            }
          }
          document.querySelector(`g.node-group[data-node-id="${CSS.escape(String(each.id ?? ''))}"]`)?.toggleAttribute('data-placed', Boolean(each.placed));
        }
        // A lively hand lands a slow release on a mark near it, unless Shift keeps it exactly here.
        if (moved && !thrown && isHandLively()) {
          const landed = shift ? undefined : markNear(node.fx ?? 0, node.fy ?? 0, stageNow(), MARK_REACH);
          if (landed) {
            const dx = landed.x - (node.fx ?? 0);
            const dy = landed.y - (node.fy ?? 0);
            for (const each of carried) {
              each.fx = each.x = (each.fx ?? 0) + dx;
              each.fy = each.y = (each.fy ?? 0) + dy;
            }
            sayNearHandle(`set · ${landed.name}`);
          }
          setDown(node);
          warmForSelection();
        }
        // A thrown selection is let go, or its members would gather on each other and never go home.
        if (thrown && isHandLively() && isNodeSelected(node)) setSelection([]);
        // Whatever the hand pushed on its way comes back to rest (forces.ts): a throw's after its trip home.
        if (thrown) reheatForThrow(carried, restLine);
        else if (moved) restLine();
        cacheNodes(carried);
        groupOffsets = [];
      });
}
