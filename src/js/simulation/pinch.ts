// Two fingers on the stage resize nodes, as on factshift.com. What a pinch
// resizes, in order:
//
//   the node between the fingers  one a finger is on, else the one nearest
//                                 the pinch's middle (within a short reach of
//                                 its edge), alone, even when it is selected
//   the selection                 a pinch anywhere else, when there is one:
//                                 select a node, then pinch where there is room
//   every node                    a pinch anywhere else, with none selected
//
// The nodes being resized are ringed, and a figure above the fingers is the
// radius or the factor. A spread on a node that can be a page opens it. A
// pinch that closes on the page, inside an entered frame, steps up. A
// trackpad's pinch (a wheel with ctrl) follows the same
// order from the node under the pointer, and its two-finger scroll pans. The camera zooms from the lens instead
// (initLensPinch): a pinch begun on it, or a trackpad's pinch over it,
// magnifies the stage around the screen's middle. The page itself never
// zooms: the stage takes its own touches (touch-action: none).
import { gapTo } from "./nodes/ui/paper";
import { getSelectedNodes } from "./selection";
import { getAllNodes } from "./nodes/data/selectors/multiple";
import { cacheNodesNow } from "./nodes/data/store";
import { reinitSpwashi } from "../spwashi/simulation-state";
import { refreshKeystrokeStates } from "../ui/keystroke-states";
import { canEnter, enterNode, frameParentName } from "../modes/spw/frame-page";
import { framedBy, upHref } from "../modes/spw/frame-address";
import { closeRuntimeCard } from "../modes/spw/runtime-card";
import { beginBodyPinch, bodyAt, endBodyPinch, moveBodyPinch, type BodyPinch } from "../modes/spw/body-gestures";
import { classifyBodyThreshold, classifyStageThreshold, formatScaleCue } from "../ui/scale-cue";
import { panBy, stageView, stageZoom, zoomAround } from "./camera";
import type { View } from "../../ts/simulation/view/framing";
import type { FactshiftSimulationNode } from "../../ts/types/global";

// How far past a node's edge a pinch's middle still counts as around it, and
// how far apart the fingers may start and still be pinching one node.
const AROUND = 28;
const AROUND_SPAN = 240;
const MIN_R = 6;
const MAX_R = 160;
// Octave thresholds for opt-in logarithmic depth jumps (`jump` mode or Alt+pinch):
// ordinary node resizing (default `scale` mode) never hijacks into navigation.
const SPREAD = 2;
const CLOSED = 0.5;

export type FrameGesture = "enter" | "up" | "resize";
export type PinchMode = "scale" | "jump";
export const PINCH_MODE_KEY = "set.pinch-mode/1";

/** Persisted pinch mode shared with the peer worker set (`scale` by default). */
export function getPinchMode(): PinchMode {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(PINCH_MODE_KEY) === "jump" ? "jump" : "scale";
  } catch {
    return "scale";
  }
}

export function setPinchMode(mode: PinchMode): PinchMode {
  const next: PinchMode = mode === "jump" ? "jump" : "scale";
  try {
    if (typeof localStorage !== "undefined") {
      if (next === "scale") localStorage.removeItem(PINCH_MODE_KEY);
      else localStorage.setItem(PINCH_MODE_KEY, next);
    }
  } catch {
    // Storage refused; keep default for this visit.
  }
  return next;
}

/** What a two-finger scale does to a frame on release when logarithmic jumps are enabled. */
export function frameGesture(scale: number, enterable: boolean, inFrame: boolean, onNode: boolean, allowJump = true): FrameGesture {
  if (!allowJump) return "resize";
  if (onNode && enterable && scale >= SPREAD) return "enter";
  if (inFrame && !onNode && scale <= CLOSED) return "up";
  return "resize";
}

const pointers = new Map<number, { x: number; y: number; nodeId: string | null }>();
type Scope = 'node' | 'selection' | 'all';
let pinch: {
  startDistance: number;
  startMid: { x: number; y: number };
  startView: View;
  nodes: Array<{ node: FactshiftSimulationNode; r: number }>;
  scope: Scope;
  onNode: boolean;
  gone: boolean;
  /** Whether logarithmic octave jumps are active for this gesture (`jump` mode or Alt held). */
  allowJump: boolean;
  /** A pinch whose middle is on a body, not a node: it resizes or folds the body (body-gestures.ts). */
  body?: BodyPinch;
  scale?: number;
} | null = null;

export const isPinching = (): boolean => Boolean(pinch);

let swallowUntil = 0;

/** A two-finger gesture ended a moment ago; unlike pinchAteClick, asking does not use the moment up. */
export const pinchedRecently = (): boolean => performance.now() <= swallowUntil;

/** A two-finger gesture just ended, so the click it leaves behind is not a tap. */
export function pinchAteClick(): boolean {
  if (performance.now() > swallowUntil) return false;
  swallowUntil = 0;
  return true;
}

const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const midpoint = (a: { x: number; y: number }, b: { x: number; y: number }) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const clampR = (r: number) => Math.min(MAX_R, Math.max(MIN_R, r));
const nodeById = (id: string | null) => (id ? getAllNodes().find(each => String(each.id) === id) : undefined);

/** The node nearest a point on screen, within reach of its edge. */
function nodeAround(at: { x: number; y: number }): FactshiftSimulationNode | undefined {
  let nearest: string | null = null;
  let gap = AROUND;
  document.querySelectorAll<SVGGElement>('#simulation g.node-group').forEach((group) => {
    const past = gapTo(group, at);
    if (past !== null && past < gap) {
      gap = past;
      nearest = group.getAttribute('data-node-id');
    }
  });
  return nodeById(nearest);
}

/** What a pinch resizes: a node alone, else the selection, else every node. */
function pinchTargets(node: FactshiftSimulationNode | undefined): { nodes: FactshiftSimulationNode[]; scope: Scope } {
  if (node) return { nodes: [node], scope: 'node' };
  const selected = getSelectedNodes();
  return selected.length ? { nodes: selected, scope: 'selection' } : { nodes: getAllNodes(), scope: 'all' };
}

/** Ring the nodes a pinch resizes (not every node: the whole stage says that itself). */
function markPinched(nodes: FactshiftSimulationNode[]): void {
  document.querySelectorAll('#simulation g.node-group[data-pinched]').forEach(group => group.removeAttribute('data-pinched'));
  for (const node of nodes) {
    document.querySelector(`#simulation g.node-group[data-node-id="${CSS.escape(String(node.id))}"]`)?.setAttribute('data-pinched', '');
  }
}

let note: HTMLOutputElement | null = null;

/** The figure above the fingers. It does not announce each move. Null puts it away. */
function sayPinch(
  at: { x: number; y: number } | null,
  nodes: FactshiftSimulationNode[] = [],
  scope: Scope = 'all',
  scale = 1,
  body?: BodyPinch,
  allowJump = false,
): void {
  if (!note?.isConnected) {
    note = document.body.appendChild(document.createElement('output'));
    note.id = 'pinch-said';
    note.setAttribute('aria-live', 'off');
  }
  if (!at) {
    delete note.dataset.shown;
    delete note.dataset.armed;
    return;
  }
  if (body) {
    const bodyName = body.region.fold?.word || body.region.title || 'body';
    const folded = Boolean(body.region.fold?.folded);
    const threshold = classifyBodyThreshold(scale, { bodyName, folded });
    const cue = formatScaleCue({
      plane: 'body',
      label: bodyName,
      scale,
      action: threshold.action,
      armed: threshold.armed,
    });
    note.textContent = cue.text;
    note.toggleAttribute('data-armed', cue.armed);
  } else {
    const lead = nodes[0];
    const targetName = allowJump && scope === 'node' && lead && canEnter(lead)
      ? String(lead.name ?? lead.identity ?? lead.id ?? '').trim()
      : '';
    const threshold = allowJump
      ? classifyStageThreshold(scale, {
          targetName: targetName || undefined,
          inEnteredFrame: Boolean(framedBy()) && scope !== 'node',
          parentName: frameParentName(),
        })
      : { armed: false };
    const plane = scope === 'node' ? 'node' : scope === 'selection' ? 'selection' : 'canvas';
    const cue = formatScaleCue({
      plane,
      radius: lead?.r,
      scale,
      count: nodes.length,
      label: scope === 'node' && lead ? String(lead.name ?? lead.identity ?? '').trim() : undefined,
      action: threshold.action,
      armed: threshold.armed,
    });
    note.textContent = cue.text;
    note.toggleAttribute('data-armed', cue.armed);
  }
  note.style.setProperty('--at-x', `${at.x}px`);
  note.style.setProperty('--at-y', `${at.y}px`);
  note.dataset.shown = '';
}

function restoreRadii(): void {
  if (!pinch) return;
  for (const { node, r } of pinch.nodes) node.r = r;
}

/** On release (never mid-gesture): enter an enterable node or step up when logarithmic jump is armed. */
function takeFrameGesture(scale: number): boolean {
  if (!pinch || pinch.gone || !pinch.allowJump) return Boolean(pinch?.gone);
  const node = pinch.scope === 'node' ? pinch.nodes[0]?.node : undefined;
  const gesture = frameGesture(scale, Boolean(node && canEnter(node)), Boolean(framedBy()), pinch.onNode, pinch.allowJump);
  if (gesture === 'resize') return false;
  pinch.gone = true;
  restoreRadii();
  sayPinch(null);
  markPinched([]);
  closeRuntimeCard();
  if (gesture === 'enter' && node) enterNode(node);
  else {
    const href = upHref();
    if (href) window.location.assign(href);
  }
  return true;
}

export function initStagePinch(svg: SVGSVGElement): void {
  svg.style.touchAction = 'none';

  svg.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch') return;
    // A first finger starts a new gesture: any finger not seen lifting is gone.
    if (event.isPrimary) {
      pointers.clear();
      pinch = null;
    }
    const nodeId = (event.target as Element | null)?.closest('g.node-group')?.getAttribute('data-node-id') ?? null;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, nodeId });
    if (pointers.size !== 2) return;
    const [first, second] = [...pointers.values()];
    const span = distance(first, second);
    const mid = midpoint(first, second);
    const node = nodeById(first.nodeId ?? second.nodeId) ?? (span <= AROUND_SPAN ? nodeAround(mid) : undefined);
    closeRuntimeCard();
    // Off any node, a pinch on a body is the body's: slow resizes it, quick folds or opens it.
    const allowJump = getPinchMode() === 'jump' || event.altKey;
    const body = node ? null : bodyAt(mid.x, mid.y);
    if (body) {
      pinch = { startDistance: Math.max(span, 1), startMid: mid, startView: stageView(), nodes: [], scope: 'node', onNode: false, gone: false, allowJump, body: beginBodyPinch(body), scale: 1 };
      sayPinch(mid, [], 'all', 1);
      return;
    }
    const { nodes, scope } = pinchTargets(node);
    pinch = {
      startDistance: Math.max(span, 1),
      startMid: mid,
      startView: stageView(),
      nodes: nodes.map(each => ({ node: each, r: each.r ?? 20 })),
      scope,
      onNode: scope === 'node',
      gone: false,
      allowJump,
      scale: 1,
    };
    markPinched(scope === 'all' ? [] : nodes);
    sayPinch(mid, nodes, scope, 1, undefined, allowJump);
  }, true);

  svg.addEventListener('pointermove', (event) => {
    const known = pointers.get(event.pointerId);
    if (!known) return;
    known.x = event.clientX;
    known.y = event.clientY;
    if (!pinch || pointers.size < 2) return;
    const [first, second] = [...pointers.values()];
    const scale = distance(first, second) / pinch.startDistance;
    pinch.scale = scale;
    if (pinch.body) {
      moveBodyPinch(pinch.body, scale);
      sayPinch(midpoint(first, second), [], 'all', scale, pinch.body);
      return;
    }
    if (pinch.nodes.length) {
      for (const { node, r } of pinch.nodes) node.r = clampR(r * scale);
      sayPinch(midpoint(first, second), pinch.nodes.map(each => each.node), pinch.scope, scale, undefined, pinch.allowJump);
      return;
    }
    const mid = midpoint(first, second);
    zoomAround(scale, pinch.startMid, pinch.startView);
    panBy(mid.x - pinch.startMid.x, mid.y - pinch.startMid.y);
  }, true);

  const lift = (event: PointerEvent) => {
    if (!pointers.delete(event.pointerId)) return;
    if (pinch && pointers.size < 2) {
      swallowUntil = performance.now() + 400;
      if (pinch.body) endBodyPinch(pinch.body, pinch.scale ?? 1);
      else takeFrameGesture(pinch.scale ?? 1);
      const resized = pinch.nodes.length > 0 && !pinch.gone;
      pinch = null;
      markPinched([]);
      sayPinch(null);
      // The reinit builds its nodes from the cache; the new sizes go in first.
      if (resized) {
        cacheNodesNow();
        reinitSpwashi();
      }
      refreshKeystrokeStates();
    }
  };
  // A finger can lift anywhere on the page, not only over the stage.
  window.addEventListener('pointerup', lift, true);
  window.addEventListener('pointercancel', lift, true);

  // A trackpad: pinch (ctrl + wheel) resizes the node under the pointer, else
  // the selection, else every node; scrolling pans.
  let settle: ReturnType<typeof setTimeout> | undefined;
  let wheeled: {
    nodes: FactshiftSimulationNode[];
    scope: Scope;
    scale: number;
    base: Array<{ node: FactshiftSimulationNode; r: number }>;
    gone: boolean;
    allowJump: boolean;
    body?: BodyPinch;
    last?: number;
  } | null = null;
  svg.addEventListener('wheel', (event) => {
    event.preventDefault();
    if (event.ctrlKey) {
      const allowJump = getPinchMode() === 'jump' || event.altKey;
      if (!wheeled) {
        const under = (event.target as Element | null)?.closest('g.node-group')?.getAttribute('data-node-id') ?? null;
        // Off any node, a trackpad pinch over a body is the body's (body-gestures.ts).
        const body = under ? null : bodyAt(event.clientX, event.clientY);
        if (body) {
          wheeled = { nodes: [], scope: 'node', scale: 1, base: [], gone: false, allowJump, body: beginBodyPinch(body) };
          closeRuntimeCard();
        }
      }
      if (wheeled?.body) {
        const held = wheeled;
        const pinchedBody = held.body!;
        held.scale *= Math.exp(-event.deltaY / 320);
        held.last = performance.now();
        moveBodyPinch(pinchedBody, held.scale);
        sayPinch({ x: event.clientX, y: event.clientY }, [], 'all', held.scale, pinchedBody);
        clearTimeout(settle);
        settle = setTimeout(() => {
          wheeled = null;
          sayPinch(null);
          endBodyPinch(pinchedBody, held.scale, held.last);
        }, 280);
        return;
      }
      if (!wheeled) {
        const under = (event.target as Element | null)?.closest('g.node-group')?.getAttribute('data-node-id') ?? null;
        const targets = pinchTargets(nodeById(under));
        wheeled = {
          ...targets,
          scale: 1,
          base: targets.nodes.map(node => ({ node, r: node.r ?? 20 })),
          gone: false,
          allowJump,
        };
        closeRuntimeCard();
        markPinched(wheeled.scope === 'all' ? [] : wheeled.nodes);
      }
      if (wheeled.gone) return;
      if (allowJump) wheeled.allowJump = true;
      const factor = Math.exp(-event.deltaY / 320);
      wheeled.scale *= factor;
      for (const each of wheeled.nodes) each.r = clampR((each.r ?? 20) * factor);
      sayPinch({ x: event.clientX, y: event.clientY }, wheeled.nodes, wheeled.scope, wheeled.scale, undefined, wheeled.allowJump);
      clearTimeout(settle);
      settle = setTimeout(() => {
        const held = wheeled;
        wheeled = null;
        markPinched([]);
        sayPinch(null);
        if (!held || held.gone) return;
        const node = held.scope === 'node' ? held.nodes[0] : undefined;
        const gesture = frameGesture(held.scale, Boolean(node && canEnter(node)), Boolean(framedBy()), held.scope === 'node', held.allowJump);
        if (gesture !== 'resize') {
          for (const { node: each, r } of held.base) each.r = r;
          if (gesture === 'enter' && node) enterNode(node);
          else {
            const href = upHref();
            if (href) window.location.assign(href);
          }
          return;
        }
        cacheNodesNow();
        reinitSpwashi();
      }, 280);
    } else {
      panBy(-event.deltaX, -event.deltaY);
      clearTimeout(settle);
      settle = setTimeout(() => refreshKeystrokeStates(), 180);
      return;
    }
    refreshKeystrokeStates();
  }, { passive: false });
}

/**
 * The camera's zoom, from the mark: a pinch whose first finger is on the
 * focal square or the lens, or within a thumb of either (the second may land
 * anywhere), or a trackpad's pinch over that same region, zooms the stage
 * around the screen's middle. A drag the first finger started is taken back
 * once a second finger comes, and the click its lift brings is not a tap.
 */
export function initLensPinch(lens: HTMLElement): void {
  if (lens.dataset.lensPinch) return;
  lens.dataset.lensPinch = '';
  const middle = () => ({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
  const fingers = new Map<number, { x: number; y: number }>();
  let lensFinger = -1;
  let start: { distance: number; view: View } | null = null;
  let swallowUntil = 0;
  // The square and the lens are small. A thumb may miss either by this much
  // and still be scaling, and the second finger may land anywhere.
  const REACH = 48;

  const regionOf = (id: string): DOMRect | null => {
    const el = document.getElementById(id);
    if (!el || (el as HTMLElement).hidden) return null;
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0 ? box : null;
  };
  const inScaleRegion = (x: number, y: number): boolean => [regionOf('focal-square'), regionOf('tool-lens')]
    .some(box => box !== null && x >= box.left - REACH && x <= box.right + REACH && y >= box.top - REACH && y <= box.bottom + REACH);
  const onMark = (event: PointerEvent): boolean => {
    const target = event.target as Element | null;
    if (target?.closest('g.node-group, a, input, textarea, select')) return false;
    if (target?.closest('button') && !target.closest('#focal-square')) return false;
    return inScaleRegion(event.clientX, event.clientY);
  };
  let zoomNote: HTMLOutputElement | null = null;
  let zoomTimer = 0;
  const sayZoom = () => {
    if (!zoomNote?.isConnected) {
      zoomNote = document.body.appendChild(document.createElement('output'));
      zoomNote.id = 'lens-zoom';
      zoomNote.setAttribute('aria-live', 'off');
    }
    const mark = regionOf('focal-square');
    if (mark) {
      zoomNote.style.left = `${mark.left + mark.width / 2}px`;
      zoomNote.style.top = `${Math.max(8, mark.top - 10)}px`;
    }
    const zoom = stageZoom();
    const nearHome = Math.abs(zoom - 1) < 0.02;
    const frameTag = framedBy() ? frameParentName() || 'frame' : '';
    const cue = formatScaleCue({
      plane: 'stage',
      label: frameTag || undefined,
      scale: zoom,
      action: nearHome ? 'home' : zoom > 2 ? '#>close' : zoom < 0.5 ? '^wide' : undefined,
      armed: !nearHome && (zoom >= 2 || zoom <= 0.5),
    });
    zoomNote.textContent = cue.text;
    zoomNote.toggleAttribute('data-armed', cue.armed);
    zoomNote.dataset.shown = '';
    window.clearTimeout(zoomTimer);
    zoomTimer = window.setTimeout(() => { if (zoomNote) delete zoomNote.dataset.shown; }, 1100);
  };

  window.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch') return;
    if (lensFinger >= 0 && event.pointerId !== lensFinger && fingers.size === 1) {
      // The second finger is the mark's, wherever it lands: not a node's drag
      // or the stage's pinch. The first finger may have started a drag.
      event.stopPropagation();
      fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const [a, b] = [...fingers.values()];
      start = { distance: Math.max(distance(a, b), 1), view: stageView() };
      for (const id of ['tool-lens', 'focal-square']) {
        document.getElementById(id)?.dispatchEvent(new PointerEvent('pointercancel', { pointerId: lensFinger, pointerType: 'touch', bubbles: true }));
      }
      return;
    }
    if (fingers.size || lensFinger >= 0 || !onMark(event)) return;
    lensFinger = event.pointerId;
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  }, true);

  window.addEventListener('pointermove', (event) => {
    const finger = fingers.get(event.pointerId);
    if (!finger) return;
    finger.x = event.clientX;
    finger.y = event.clientY;
    if (!start || fingers.size < 2) return;
    const [a, b] = [...fingers.values()];
    zoomAround(distance(a, b) / start.distance, middle(), start.view);
    sayZoom();
  }, true);

  const lift = (event: PointerEvent) => {
    if (!fingers.delete(event.pointerId)) return;
    if (event.pointerId === lensFinger) lensFinger = -1;
    if (start) swallowUntil = performance.now() + 350;
    if (fingers.size < 2 && start) {
      start = null;
      refreshKeystrokeStates();
    }
    if (!fingers.size) lensFinger = -1;
  };
  window.addEventListener('pointerup', lift, true);
  window.addEventListener('pointercancel', (event) => {
    // The cancel this module sends the mark's drag is not a lift.
    const target = event.target as Element | null;
    if (fingers.size === 2 && (target === lens || target?.id === 'focal-square')) return;
    lift(event);
  }, true);
  const swallowClick = (event: Event) => {
    if (performance.now() > swallowUntil) return;
    swallowUntil = 0;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  lens.addEventListener('click', swallowClick, true);
  document.getElementById('focal-square')?.addEventListener('click', swallowClick, true);

  // A trackpad pinch over the mark or the lens zooms the camera. The cursor
  // may sit in the pad around either; it does not have to be on the nub.
  window.addEventListener('wheel', (event) => {
    if (!event.ctrlKey || !inScaleRegion(event.clientX, event.clientY)) return;
    event.preventDefault();
    zoomAround(Math.exp(-event.deltaY / 320), middle());
    sayZoom();
    refreshKeystrokeStates();
  }, { passive: false, capture: true });
}
