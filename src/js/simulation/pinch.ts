// Two fingers on the stage resize nodes, as on factshift.com: on a node,
// that node (the selection with it, when it is selected); anywhere else,
// every node. A trackpad's pinch (a wheel with ctrl) resizes every node too,
// and its two-finger scroll pans. The camera zooms from the lens instead
// (initLensPinch): a pinch begun on it, or a trackpad's pinch over it,
// magnifies the stage around the screen's middle. The page itself never
// zooms: the stage takes its own touches (touch-action: none).
import { getSelectedNodes, isNodeSelected } from "./selection";
import { getAllNodes } from "./nodes/data/selectors/multiple";
import { reinitSpwashi } from "../spwashi/simulation-state";
import { refreshKeystrokeStates } from "../ui/keystroke-states";
import type { FactshiftSimulationNode } from "../../ts/types/global";

const MIN_ZOOM = 0.35;
const MAX_ZOOM = 3;

const view = { k: 1, x: 0, y: 0 };
const pointers = new Map<number, { x: number; y: number; nodeId: string | null }>();
let pinch: {
  startDistance: number;
  startMid: { x: number; y: number };
  startView: typeof view;
  nodes: Array<{ node: FactshiftSimulationNode; r: number }>;
} | null = null;

export const isPinching = (): boolean => Boolean(pinch);
export const isStageMoved = (): boolean => view.k !== 1 || view.x !== 0 || view.y !== 0;

function applyView(): void {
  document.querySelector('#simulation .simulation-content')
    ?.setAttribute('transform', `translate(${view.x} ${view.y}) scale(${view.k})`);
}

/** Zoom by a factor around a screen point, keeping that point still. */
function zoomAround(factor: number, at: { x: number; y: number }, from = view): void {
  const svg = document.querySelector<SVGSVGElement>('#simulation');
  const box = svg?.getBoundingClientRect();
  const px = at.x - (box?.left ?? 0);
  const py = at.y - (box?.top ?? 0);
  const k = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, from.k * factor));
  view.x = px - ((px - from.x) * k) / from.k;
  view.y = py - ((py - from.y) * k) / from.k;
  view.k = k;
  applyView();
}

export function resetStageView(): void {
  view.k = 1;
  view.x = 0;
  view.y = 0;
  applyView();
  refreshKeystrokeStates();
}

const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const midpoint = (a: { x: number; y: number }, b: { x: number; y: number }) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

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
    const onNode = first.nodeId ?? second.nodeId;
    const node = onNode ? getAllNodes().find(each => String(each.id) === onNode) : undefined;
    const nodes = node ? (isNodeSelected(node) ? getSelectedNodes() : [node]) : getAllNodes();
    pinch = {
      startDistance: Math.max(distance(first, second), 1),
      startMid: midpoint(first, second),
      startView: { ...view },
      nodes: nodes.map(each => ({ node: each, r: each.r ?? 20 })),
    };
  }, true);

  svg.addEventListener('pointermove', (event) => {
    const known = pointers.get(event.pointerId);
    if (!known) return;
    known.x = event.clientX;
    known.y = event.clientY;
    if (!pinch || pointers.size < 2) return;
    const [first, second] = [...pointers.values()];
    const scale = distance(first, second) / pinch.startDistance;
    if (pinch.nodes.length) {
      for (const { node, r } of pinch.nodes) node.r = Math.min(160, Math.max(6, r * scale));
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
      const resized = pinch.nodes.length > 0;
      pinch = null;
      if (resized) reinitSpwashi();
      refreshKeystrokeStates();
    }
  };
  // A finger can lift anywhere on the page, not only over the stage.
  window.addEventListener('pointerup', lift, true);
  window.addEventListener('pointercancel', lift, true);

  // A trackpad: pinch (ctrl + wheel) resizes every node; scrolling pans.
  let settle: ReturnType<typeof setTimeout> | undefined;
  svg.addEventListener('wheel', (event) => {
    event.preventDefault();
    if (event.ctrlKey) {
      const factor = Math.exp(-event.deltaY / 200);
      for (const node of getAllNodes()) node.r = Math.min(160, Math.max(6, (node.r ?? 20) * factor));
      clearTimeout(settle);
      settle = setTimeout(() => reinitSpwashi(), 250);
    } else {
      view.x -= event.deltaX;
      view.y -= event.deltaY;
      applyView();
    }
    refreshKeystrokeStates();
  }, { passive: false });
}

/**
 * The camera's zoom, from the lens: a pinch whose first finger is on the lens
 * (the second may land anywhere), or a trackpad's pinch over it, zooms the
 * stage around the screen's middle. The lens's own swipe is taken back once a
 * second finger comes, and the click its lift brings is not a tap.
 */
export function initLensPinch(lens: HTMLElement): void {
  if (lens.dataset.lensPinch) return;
  lens.dataset.lensPinch = '';
  const middle = () => ({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
  const fingers = new Map<number, { x: number; y: number }>();
  let lensFinger = -1;
  let start: { distance: number; view: typeof view } | null = null;
  let swallowUntil = 0;

  lens.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch' || fingers.size) return;
    lensFinger = event.pointerId;
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  }, true);

  window.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch' || lensFinger < 0 || event.pointerId === lensFinger || fingers.size !== 1) return;
    // The second finger is the lens's, wherever it lands: not a node's drag
    // or the stage's pinch.
    event.stopPropagation();
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    lens.dispatchEvent(new PointerEvent('pointercancel', { pointerId: lensFinger, pointerType: 'touch' }));
    const [a, b] = [...fingers.values()];
    start = { distance: Math.max(distance(a, b), 1), view: { ...view } };
  }, true);

  window.addEventListener('pointermove', (event) => {
    const finger = fingers.get(event.pointerId);
    if (!finger) return;
    finger.x = event.clientX;
    finger.y = event.clientY;
    if (!start || fingers.size < 2) return;
    const [a, b] = [...fingers.values()];
    zoomAround(distance(a, b) / start.distance, middle(), start.view);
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
    // The cancel this module sends the lens's swipe is not a lift.
    if (event.target === lens && fingers.size === 2) return;
    lift(event);
  }, true);
  lens.addEventListener('click', (event) => {
    if (performance.now() > swallowUntil) return;
    swallowUntil = 0;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  // A trackpad's pinch over the lens zooms the camera.
  lens.addEventListener('wheel', (event) => {
    if (!event.ctrlKey) return;
    event.preventDefault();
    zoomAround(Math.exp(-event.deltaY / 200), middle());
    refreshKeystrokeStates();
  }, { passive: false });
}
