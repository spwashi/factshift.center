// The camera: where the stage is seen from. It is aimed at something or it is in
// a hand. Aimed at home, it shows what is held (a line, or a file's map) whole
// and as large as the page leaves room for (view/framing.ts): under the title,
// clear of the corners, beside an open tool. Aimed at a box, it shows that one.
// A pan or a zoom puts it in the hand, and there it stays until it is sent home
// or what is held next would be out of its sight.
import { setFramedRegion } from "../modes/spw/tree-place";
import { refreshKeystrokeStates } from "../ui/keystroke-states";
import { WALL, setStage } from "../../ts/simulation/stage";
import { stageChanged } from "../../ts/simulation/stage-mark";
import { beside, framing, isClear, reachOf, shareSeen, type Box, type Shown, type View } from "../../ts/simulation/view/framing";

const MIN_ZOOM = 0.35;
const MAX_ZOOM = 3;
const MOVE_MS = 260;

const view: View = { k: 1, x: 0, y: 0 };
let home: View = { ...view };
/** Home is here now, and the stage is what it shows. */
function settleHome(next: View): void {
  home = next;
  const box = stage();
  const by = matWidth();
  setStage(box && {
    x: (by - next.x) / next.k,
    y: (by - next.y) / next.k,
    width: (box.width - by * 2) / next.k,
    height: (box.height - by * 2) / next.k,
  }, 1 / next.k);
  stageChanged();
}

let aim: 'home' | 'hand' | (() => View | null) = 'home';

/** The camera's zoom: canvas units times this are screen pixels. */
export const stageScale = (): number => view.k;
/** How much closer than home the camera stands: 1 at home. */
export const stageZoom = (): number => view.k / home.k;
export const stageView = (): View => ({ ...view });
/** Whether the camera is anywhere but home. */
export const isStageMoved = (): boolean => aim !== 'home';

const listeners = new Set<(zoom: number) => void>();
/** Follow the camera: called with its zoom from home. */
export function onStageView(listener: (zoom: number) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function applyView(): void {
  document.querySelector('#simulation .simulation-content')
    ?.setAttribute('transform', `translate(${view.x} ${view.y}) scale(${view.k})`);
  listeners.forEach(listener => listener(stageZoom()));
}

let moving = 0;

/** Go to a view, eased in a quarter second, or at once when motion is reduced. */
function goTo(to: View, atOnce = false): void {
  cancelAnimationFrame(moving);
  const from = { ...view };
  const near = Math.abs(to.k - from.k) < 0.002 && Math.abs(to.x - from.x) < 0.5 && Math.abs(to.y - from.y) < 0.5;
  if (near || atOnce || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    Object.assign(view, to);
    applyView();
    refreshKeystrokeStates();
    return;
  }
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, Math.max(0, (now - start) / MOVE_MS));
    const ease = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
    view.k = from.k + (to.k - from.k) * ease;
    view.x = from.x + (to.x - from.x) * ease;
    view.y = from.y + (to.y - from.y) * ease;
    applyView();
    if (t < 1) moving = requestAnimationFrame(step);
    else refreshKeystrokeStates();
  };
  moving = requestAnimationFrame(step);
}

// ── in a hand ──────────────────────────────────────────────────────────────

/** Zoom by a factor around a screen point, keeping that point still. */
export function zoomAround(factor: number, at: { x: number; y: number }, from: View = view): void {
  cancelAnimationFrame(moving);
  aim = 'hand';
  const box = stage();
  const px = at.x - (box?.x ?? 0);
  const py = at.y - (box?.y ?? 0);
  const k = Math.min(MAX_ZOOM, Math.max(Math.min(from.k, MIN_ZOOM), from.k * factor));
  Object.assign(view, { k, x: px - ((px - from.x) * k) / from.k, y: py - ((py - from.y) * k) / from.k });
  applyView();
}

export function panBy(dx: number, dy: number): void {
  cancelAnimationFrame(moving);
  aim = 'hand';
  view.x += dx;
  view.y += dy;
  applyView();
}

// ── the room ───────────────────────────────────────────────────────────────

// What lies over the stage and stays there. A menu, a card or the title's own
// editor passes over it, and nothing moves for those.
const OVER = "h1, #title-md5, #main-wonder-button, #held-expressions, #document-nav, #hotkey-menu-toggle, #look-open, #focal-square, #tool-lens, #arrival-next";
const TOOL = "#mode-container > section, #look-tray";
// Between what is framed and the stage's edge or a box over it, in pixels.
const EDGE = 16;
const GAP = 12;

function stage(): Box | null {
  const box = document.querySelector<SVGSVGElement>('#simulation')?.getBoundingClientRect();
  return box?.width && box.height ? { x: box.x, y: box.y, width: box.width, height: box.height } : null;
}

/** What the mat hides on every side, when there is one (ui/canvas-edge.ts): its border. */
const matWidth = (): number => document.querySelector<HTMLElement>("#canvas-mat")?.clientLeft ?? 0;
/** What the canvas's edge takes of the stage: a mat, or the room round a wall. */
const edgeWidth = (): number => (document.body.dataset.frame === "box" ? WALL : matWidth());

const grow = (box: Box, by: number): Box => ({ x: box.x - by, y: box.y - by, width: box.width + by * 2, height: box.height + by * 2 });

const boxesOf = (selector: string, from: Box): Box[] => [...document.querySelectorAll<HTMLElement>(selector)]
  .map(element => element.getBoundingClientRect())
  .filter(box => box.width && box.height)
  .map(({ x, y, width, height }) => ({ x: x - from.x, y: y - from.y, width, height }));

/** The stage and what lies over it, in the stage's own pixels. */
function room(): { stage: Box; over: Box[]; tools: Box[] } | null {
  const box = stage();
  return box && { stage: { ...box, x: 0, y: 0 }, over: boxesOf(OVER, box), tools: boxesOf(TOOL, box) };
}

const frame = (box: Box, what: Shown, on: Box, covers: Box[], pad = 0): View =>
  framing(box, grow(on, -edgeWidth() - (on.width < 640 ? EDGE / 2 : EDGE)), covers.map(cover => grow(cover, GAP)), reachOf(what, on), pad);

/** Whether two boxes are about the same thing: one's middle is inside the other. */
const isSame = (box: Box, about: Box): boolean => {
  const x = about.x + about.width / 2;
  const y = about.y + about.height / 2;
  return x >= box.x - 1 && x <= box.x + box.width + 1 && y >= box.y - 1 && y <= box.y + box.height + 1;
};

/** Stand a card beside what it is about, a box of the page, clear of what lies over the stage. */
export function standBeside(card: HTMLElement, about: Box): void {
  const { width, height } = card.getBoundingClientRect();
  const page = { x: 0, y: 0, width: document.documentElement.clientWidth, height: document.documentElement.clientHeight };
  const over = [OVER, TOOL].flatMap(each => boxesOf(each, page)).map(box => grow(box, 4));
  // The words round it, each its slip: a card stands off them while there is table to stand on.
  const words = boxesOf("#simulation g.node-group:not([data-look='tab']) > .node-shape", page).filter(box => box.width && !isSame(box, about));
  const { x, y } = beside({ width, height }, about, grow(page, -8), over, words);
  card.style.left = `${Math.round(x)}px`;
  card.style.top = `${Math.round(y)}px`;
}

/**
 * Send the camera to a box of the canvas (in the canvas's own units): a file
 * map's cell, a line's region (file-map.ts). The first step of fractal zoom.
 */
export function zoomToBox(target: Box & { id?: string }, pad = 24): void {
  setFramedRegion(target.id ?? "");
  if (!target.width || !target.height) return;
  const { x, y, width, height } = target;
  const look = () => {
    const now = room();
    return now && frame({ x, y, width, height }, 'part', now.stage, [...now.over, ...now.tools], pad);
  };
  const to = look();
  if (!to) return;
  aim = look;
  goTo(to);
}

// ── home ───────────────────────────────────────────────────────────────────

// Out of the hand's sight: less than this much of what could be seen of it is.
const LOST = 0.3;
// Shown this much larger, a line is worth moving the camera for.
const LARGER = 1.3;

// The cloth past a line's words (view/patchwork.ts) is part of what is held, where there is room for it.
const SKIRT = 38;
const skirtOn = (on: Box): number => (document.body.dataset.patchwork && held?.kind === 'line' && on.width >= 640 ? SKIRT : 0);

/** What home shows. */
let held: { box: Box; kind: 'line' | 'map' } | null = null;

/**
 * Where home is, for what is held and the room there is. A tool that would
 * leave a line less than it can be read in is not counted: the line keeps its
 * place, and the tool lies over it.
 */
function homeNow(): View {
  const now = room();
  if (!now || !held) return { k: 1, x: 0, y: 0 };
  const pad = skirtOn(now.stage);
  const beside = frame(held.box, held.kind, now.stage, [...now.over, ...now.tools], pad);
  if (!now.tools.length || isClear(held.box, beside, now.stage, now.tools)) return beside;
  return frame(held.box, held.kind, now.stage, now.over, pad);
}

/** Whether home as it is still shows all of what is held, about as large as `next` would. */
function stillWhole(next: View): boolean {
  const now = room();
  return Boolean(held && now && next.k / home.k < LARGER && isClear(grow(held.box, skirtOn(now.stage)), home, now.stage, [...now.over, ...now.tools]));
}

/** Back home. */
export function resetStageView(): void {
  setFramedRegion("");
  settleHome(homeNow());
  aim = 'home';
  goTo(home);
}

/**
 * The room round the stage changed: the camera comes home again, or back to
 * what it was sent to. `keep`: not while what it shows is whole and clear.
 */
function settleInRoom({ atOnce = false, keep = false } = {}): void {
  const next = homeNow();
  if (aim === 'home' && keep && stillWhole(next)) return;
  settleHome(next);
  const to = aim === 'home' ? home : aim === 'hand' ? null : aim();
  if (to) goTo(to, atOnce);
}

/**
 * What is held now, a line or a file's map: home is where it shows whole. While
 * the camera is home and already shows all of it, about as large as it could,
 * it keeps still, so that a line edited, or the next line of a file, is read
 * where the last one was.
 */
export function showWhole(box: Box | null, kind: 'line' | 'map' = 'line'): void {
  // From nothing, or from a map to a line, there is nothing to follow across: it is a cut.
  const cut = held?.kind !== kind;
  held = box?.width && box.height ? { box, kind } : null;
  const next = homeNow();
  if (aim === 'home') {
    if (!cut && stillWhole(next)) return;
    settleHome(next);
    goTo(home, cut);
    return;
  }
  settleHome(next);
  const on = room()?.stage;
  if (held && on && shareSeen(held.box, view, on) < LOST) resetStageView();
  else listeners.forEach(listener => listener(stageZoom()));
}

/** Follow the room: the window's own size, and a tool opened, put away, or set down somewhere else. */
export function initCamera(): void {
  const body = document.body;
  if (body.dataset.camera !== undefined) return;
  body.dataset.camera = '';
  let asked = 0;
  const soon = (how: Parameters<typeof settleInRoom>[0]) => {
    cancelAnimationFrame(asked);
    asked = requestAnimationFrame(() => settleInRoom(how));
  };
  window.addEventListener('resize', () => soon({ atOnce: true }));
  // The body says when a tool shows (tool-window.ts, look-tray.ts) and when the handle it hangs from is carried (focal-point.ts).
  const isOpen = () => ['data-tool-window', 'data-looks'].filter(name => body.hasAttribute(name)).length;
  let open = isOpen();
  let carried = false;
  new MutationObserver(() => {
    const wasOpen = open;
    const wasCarried = carried;
    open = isOpen();
    carried = body.dataset.handle === 'carrying';
    if (open !== wasOpen || (wasCarried && !carried)) soon({ keep: open >= wasOpen });
  }).observe(body, { attributes: true, attributeFilter: ['data-tool-window', 'data-looks', 'data-handle'] });
  // Another edge leaves another room, and each table's mat is its own width. One only tried on moves nothing.
  new MutationObserver(changes => {
    if (!body.hasAttribute('data-trying')) soon({ keep: changes.every(change => change.attributeName !== 'data-frame') });
  }).observe(body, { attributes: true, attributeFilter: ['data-frame', 'data-table', 'data-patchwork'] });
  // One tool for another, or a tool that grew.
  const sized = new ResizeObserver(() => { if (open) soon({ keep: true }); });
  document.querySelectorAll(TOOL).forEach(tool => sized.observe(tool));
}
