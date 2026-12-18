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
import { getSelectedNodes } from "./selection";
import { getAllNodes } from "./nodes/data/selectors/multiple";
import { cacheNodesNow } from "./nodes/data/store";
import { reinitSpwashi } from "../spwashi/simulation-state";
import { refreshKeystrokeStates } from "../ui/keystroke-states";
import { canEnter, enterNode, frameParentName } from "../modes/spw/frame-page";
import { framedBy, upHref } from "../modes/spw/frame-address";
import { closeRuntimeCard } from "../modes/spw/runtime-card";
import { beginBodyPinch, bodyAt, endBodyPinch, moveBodyPinch, type BodyPinch } from "../modes/spw/body-gestures";
import { setFramedRegion } from "../modes/spw/tree-place";
import { classifyBodyThreshold, classifyStageThreshold, formatScaleCue } from "../ui/scale-cue";
import type { FactshiftSimulationNode } from "../../ts/types/global";

const MIN_ZOOM = 0.35;
const MAX_ZOOM = 3;
// How far past a node's edge a pinch's middle still counts as around it, and
// how far apart the fingers may start and still be pinching one node.
const AROUND = 28;
const AROUND_SPAN = 240;
const MIN_R = 6;
const MAX_R = 160;
// A spread this wide on a node that can be a page opens it. A pinch this
// closed on the page, inside an entered frame, steps back to the parent.
const SPREAD = 1.35;
const CLOSED = 0.65;

export type FrameGesture = "enter" | "up" | "resize";

/** What a two-finger scale does to a frame, once it has crossed a threshold. */
export function frameGesture(scale: number, enterable: boolean, inFrame: boolean, onNode: boolean): FrameGesture {
  if (onNode && enterable && scale >= SPREAD) return "enter";
  if (inFrame && !onNode && scale <= CLOSED) return "up";
  return "resize";
}

const view = { k: 1, x: 0, y: 0 };
const pointers = new Map<number, { x: number; y: number; nodeId: string | null }>();
type Scope = 'node' | 'selection' | 'all';
let pinch: {
  startDistance: number;
  startMid: { x: number; y: number };
  startView: typeof view;
  nodes: Array<{ node: FactshiftSimulationNode; r: number }>;
  scope: Scope;
  onNode: boolean;
  gone: boolean;
  /** A pinch whose middle is on a body, not a node: it resizes or folds the body (body-gestures.ts). */
  body?: BodyPinch;
  scale?: number;
} | null = null;

export const isPinching = (): boolean => Boolean(pinch);
/** The camera's zoom: canvas units times this are screen pixels. */
export const stageScale = (): number => view.k;
export const isStageMoved = (): boolean => view.k !== 1 || view.x !== 0 || view.y !== 0;

let swallowUntil = 0;

/** A two-finger gesture ended a moment ago; unlike pinchAteClick, asking does not use the moment up. */
export const pinchedRecently = (): boolean => performance.now() <= swallowUntil;

/** A two-finger gesture just ended, so the click it leaves behind is not a tap. */
export function pinchAteClick(): boolean {
  if (performance.now() > swallowUntil) return false;
  swallowUntil = 0;
  return true;
}

const stageViewListeners = new Set<(k: number) => void>();

export function onStageView(listener: (k: number) => void): () => void {
  stageViewListeners.add(listener);
  return () => stageViewListeners.delete(listener);
}

function applyView(): void {
  document.querySelector('#simulation .simulation-content')
    ?.setAttribute('transform', `translate(${view.x} ${view.y}) scale(${view.k})`);
  stageViewListeners.forEach(listener => listener(view.k));
}

/** Zoom by a factor around a screen point, keeping that point still. */
function zoomAround(factor: number, at: { x: number; y: number }, from = view): void {
  const svg = document.querySelector<SVGSVGElement>('#simulation');
  const box = svg?.getBoundingClientRect();
  const px = at.x - (box?.left ?? 0);
  const py = at.y - (box?.top ?? 0);
  const k = Math.min(MAX_ZOOM, Math.max(Math.min(from.k, MIN_ZOOM), from.k * factor));
  view.x = px - ((px - from.x) * k) / from.k;
  view.y = py - ((py - from.y) * k) / from.k;
  view.k = k;
  applyView();
}

export function resetStageView(): void {
  cancelAnimationFrame(framing);
  setFramedRegion("");
  view.k = 1;
  view.x = 0;
  view.y = 0;
  applyView();
  refreshKeystrokeStates();
}

const FRAME_MS = 260;
let framing = 0;

/**
 * Frame a box of the canvas (in the canvas's own units) as a camera move: the
 * box fills the stage with a margin, eased in a quarter second, or at once
 * when motion is reduced. The first step of fractal zoom: a file map's
 * cluster, a line's region (file-map.ts).
 */
export function zoomToBox(target: { id?: string; x: number; y: number; width: number; height: number }, pad = 24, inset: StageInset = NO_INSET, minimum = MIN_ZOOM): void {
  setFramedRegion(target.id ?? "");
  const size = document.querySelector<SVGSVGElement>('#simulation')?.getBoundingClientRect();
  if (!size || !target.width || !target.height) return;
  if (inset === NO_INSET && target.id?.startsWith("anatomy:") && target.id.endsWith(":definition")) {
    inset = chromeInset(size);
  }
  const open = Math.max(1, size.height - inset.top - inset.bottom);
  const k = Math.min(MAX_ZOOM, Math.max(minimum, Math.min(size.width / (target.width + pad * 2), open / (target.height + pad * 2))));
  easeView({
    k,
    x: size.width / 2 - k * (target.x + target.width / 2),
    y: inset.top + open / 2 - k * (target.y + target.height / 2),
  });
}

/** Move the camera to a view, eased in a quarter second, or at once when motion is reduced. */
function easeView(to: { k: number; x: number; y: number }): void {
  const from = { ...view };
  cancelAnimationFrame(framing);
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    Object.assign(view, to);
    applyView();
    refreshKeystrokeStates();
    return;
  }
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / FRAME_MS);
    const ease = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
    view.k = from.k + (to.k - from.k) * ease;
    view.x = from.x + (to.x - from.x) * ease;
    view.y = from.y + (to.y - from.y) * ease;
    applyView();
    if (t < 1) framing = requestAnimationFrame(step);
    else refreshKeystrokeStates();
  };
  framing = requestAnimationFrame(step);
}

/** The view the reading's fit last set: while the camera still stands there, no hand has moved it, and the next held line may be fitted again. */
let readingView: { k: number; x: number; y: number } | null = null;
const atReadingView = (): boolean => Boolean(readingView && Math.abs(view.k - readingView.k) < 1e-3 && Math.abs(view.x - readingView.x) < 0.5 && Math.abs(view.y - readingView.y) < 0.5);

/**
 * The held reading shows whole (spw-talk.ts, whenever a line is held: a file's
 * arrival, a step along its lines). When it is larger than the stage leaves
 * open (on a phone a realistic line runs under the title box and the strip),
 * the camera steps back until all of it shows in the open band; when the next
 * line fits at full size, the camera comes back to it. Never closer than full
 * size, and never on a camera a hand has moved: that view is the hand's.
 * Returns whether it moved the camera.
 */
export function frameIfOverflowing(target: { x: number; y: number; width: number; height: number }, pad = 24): boolean {
  const size = document.querySelector<SVGSVGElement>('#simulation')?.getBoundingClientRect();
  if (!size || !target.width || !target.height) return false;
  if (isStageMoved() && !atReadingView()) return false;
  const inset = chromeInset(size);
  const open = size.height - inset.top - inset.bottom;
  const k = Math.max(MIN_ZOOM, Math.min(1, size.width / (target.width + pad * 2), open / (target.height + pad * 2)));
  if (k >= 0.98) {
    if (!isStageMoved()) return false;
    // It fits at full size again: back to the open stage.
    readingView = { k: 1, x: 0, y: 0 };
    setFramedRegion("");
    easeView(readingView);
    return true;
  }
  readingView = { k, x: size.width / 2 - k * (target.x + target.width / 2), y: inset.top + open / 2 - k * (target.y + target.height / 2) };
  setFramedRegion("");
  easeView(readingView);
  return true;
}

type StageInset = { top: number; bottom: number };
const NO_INSET: StageInset = { top: 0, bottom: 0 };

/** How far the title box and the held strip reach into the stage, counted only where one spans most of its width (a phone). */
function chromeInset(stage: DOMRect): StageInset {
  const spans = (box: DOMRect | undefined) => Boolean(box && box.width > stage.width * 0.5 && box.height > 0);
  const title = document.querySelector<HTMLElement>("h1")?.getBoundingClientRect();
  const strip = document.querySelector<HTMLElement>("#held-expressions:not([hidden])")?.getBoundingClientRect();
  return {
    top: spans(title) ? Math.max(0, title!.bottom - stage.top) : 0,
    bottom: spans(strip) ? Math.max(0, stage.bottom - strip!.top) : 0,
  };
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
    const circle = group.querySelector(':scope > g.node-shape circle');
    if (!circle) return;
    const box = circle.getBoundingClientRect();
    const past = Math.hypot(box.left + box.width / 2 - at.x, box.top + box.height / 2 - at.y) - box.width / 2;
    if (past < gap) {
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
    const targetName = scope === 'node' && lead && canEnter(lead)
      ? String(lead.name ?? lead.identity ?? lead.id ?? '').trim()
      : '';
    const threshold = classifyStageThreshold(scale, {
      targetName: targetName || undefined,
      inEnteredFrame: Boolean(framedBy()) && scope !== 'node',
      parentName: frameParentName(),
    });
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

/** Spread opens an enterable node. A closing pinch on the page steps up. */
function takeFrameGesture(scale: number): boolean {
  if (!pinch || pinch.gone) return Boolean(pinch?.gone);
  const node = pinch.scope === 'node' ? pinch.nodes[0]?.node : undefined;
  const gesture = frameGesture(scale, Boolean(node && canEnter(node)), Boolean(framedBy()), pinch.onNode);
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
    const body = node ? null : bodyAt(mid.x, mid.y);
    if (body) {
      pinch = { startDistance: Math.max(span, 1), startMid: mid, startView: { ...view }, nodes: [], scope: 'node', onNode: false, gone: false, body: beginBodyPinch(body), scale: 1 };
      sayPinch(mid, [], 'all', 1);
      return;
    }
    const { nodes, scope } = pinchTargets(node);
    pinch = {
      startDistance: Math.max(span, 1),
      startMid: mid,
      startView: { ...view },
      nodes: nodes.map(each => ({ node: each, r: each.r ?? 20 })),
      scope,
      onNode: scope === 'node',
      gone: false,
    };
    markPinched(scope === 'all' ? [] : nodes);
    sayPinch(mid, nodes, scope);
  }, true);

  svg.addEventListener('pointermove', (event) => {
    const known = pointers.get(event.pointerId);
    if (!known) return;
    known.x = event.clientX;
    known.y = event.clientY;
    if (!pinch || pointers.size < 2) return;
    const [first, second] = [...pointers.values()];
    const scale = distance(first, second) / pinch.startDistance;
    if (pinch.body) {
      pinch.scale = scale;
      moveBodyPinch(pinch.body, scale);
      sayPinch(midpoint(first, second), [], 'all', scale, pinch.body);
      return;
    }
    if (takeFrameGesture(scale)) return;
    if (pinch.nodes.length) {
      for (const { node, r } of pinch.nodes) node.r = clampR(r * scale);
      sayPinch(midpoint(first, second), pinch.nodes.map(each => each.node), pinch.scope, scale);
      return;
    }
    const mid = midpoint(first, second);
    zoomAround(scale, pinch.startMid, pinch.startView);
    view.x += mid.x - pinch.startMid.x;
    view.y += mid.y - pinch.startMid.y;
    applyView();
  }, true);

  const lift = (event: PointerEvent) => {
    if (!pointers.delete(event.pointerId)) return;
    if (pinch && pointers.size < 2) {
      swallowUntil = performance.now() + 400;
      if (pinch.body) endBodyPinch(pinch.body, pinch.scale ?? 1);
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
    body?: BodyPinch;
    last?: number;
  } | null = null;
  svg.addEventListener('wheel', (event) => {
    event.preventDefault();
    if (event.ctrlKey) {
      if (!wheeled) {
        const under = (event.target as Element | null)?.closest('g.node-group')?.getAttribute('data-node-id') ?? null;
        // Off any node, a trackpad pinch over a body is the body's (body-gestures.ts).
        const body = under ? null : bodyAt(event.clientX, event.clientY);
        if (body) {
          wheeled = { nodes: [], scope: 'node', scale: 1, base: [], gone: false, body: beginBodyPinch(body) };
          closeRuntimeCard();
        }
      }
      if (wheeled?.body) {
        const held = wheeled;
        const pinchedBody = held.body!;
        held.scale *= Math.exp(-event.deltaY / 200);
        held.last = performance.now();
        moveBodyPinch(pinchedBody, held.scale);
        sayPinch({ x: event.clientX, y: event.clientY }, [], 'all', held.scale, pinchedBody);
        clearTimeout(settle);
        settle = setTimeout(() => {
          wheeled = null;
          sayPinch(null);
          endBodyPinch(pinchedBody, held.scale, held.last);
        }, 250);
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
        };
        closeRuntimeCard();
        markPinched(wheeled.scope === 'all' ? [] : wheeled.nodes);
      }
      if (wheeled.gone) return;
      const factor = Math.exp(-event.deltaY / 200);
      wheeled.scale *= factor;
      const node = wheeled.scope === 'node' ? wheeled.nodes[0] : undefined;
      const gesture = frameGesture(wheeled.scale, Boolean(node && canEnter(node)), Boolean(framedBy()), wheeled.scope === 'node');
      if (gesture !== 'resize') {
        wheeled.gone = true;
        clearTimeout(settle);
        for (const { node: each, r } of wheeled.base) each.r = r;
        sayPinch(null);
        markPinched([]);
        if (gesture === 'enter' && node) enterNode(node);
        else {
          const href = upHref();
          if (href) window.location.assign(href);
        }
        return;
      }
      for (const each of wheeled.nodes) each.r = clampR((each.r ?? 20) * factor);
      sayPinch({ x: event.clientX, y: event.clientY }, wheeled.nodes, wheeled.scope, wheeled.scale);
      clearTimeout(settle);
      settle = setTimeout(() => {
        if (wheeled?.gone) {
          wheeled = null;
          return;
        }
        wheeled = null;
        markPinched([]);
        sayPinch(null);
        cacheNodesNow();
        reinitSpwashi();
      }, 250);
    } else {
      view.x -= event.deltaX;
      view.y -= event.deltaY;
      applyView();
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
  let start: { distance: number; view: typeof view } | null = null;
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
    const nearHome = Math.abs(view.k - 1) < 0.02;
    const frameTag = framedBy() ? frameParentName() || 'frame' : '';
    const cue = formatScaleCue({
      plane: 'stage',
      label: frameTag || undefined,
      scale: view.k,
      action: nearHome ? 'home' : view.k > 1.35 ? '#>close' : view.k < 0.7 ? '^wide' : undefined,
      armed: !nearHome && (view.k >= 1.35 || view.k <= 0.7),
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
      start = { distance: Math.max(distance(a, b), 1), view: { ...view } };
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
    zoomAround(Math.exp(-event.deltaY / 200), middle());
    sayZoom();
    refreshKeystrokeStates();
  }, { passive: false, capture: true });
}
