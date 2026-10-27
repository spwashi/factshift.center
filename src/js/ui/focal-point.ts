import { setDocumentMode } from "../modes";
import { getSpwashiItem, setSpwashiItem } from "../spwashi/storage";
import { focalNextAction, getLastTool, setLastTool, syncFocalActions } from "./focal-actions";
import { addEditableNode } from "../simulation/editable-node";
import { isSpwashiMinimalismEnabled } from "../spwashi/ui";
import { refreshKeystrokeStates } from "./keystroke-states";
import { attachGestures, gestureKinds, type GestureMap } from "./gestures";
import { showCompass } from "./gesture-compass";
import { registerGestureKinds } from "./gesture-found";
import { getSpwashiModeOrder } from "../spwashi/navigation";
import {
  HOTKEY_OPTION,
  MAIN_MENU_OPTION,
  MINIMALISM_OPTION,
  STANDARD_OPTION,
} from "../util/toggle-interface-depth";

type FocalPointPosition = {
  x: number
  y: number
};

type StoredFocalPoint = FocalPointPosition & {
  fx?: number
  fy?: number
  placed?: boolean
};

type FocalPointState = StoredFocalPoint & {
  queuedAction: () => void
  onFocus: () => void
};

let focalPointElement: HTMLElement | null;

const focalPointMeta = {
  // Placed by a hand (drag or arrow keys). Only a placed mark is remembered;
  // otherwise it keeps its home as the page changes size.
  placed: false,
};

/** Bring the open mode's tool to hand: its first field, or its first control. */
function activateTool(): void {
  if (!document.body.dataset.mode) setDocumentMode('spw');
  const mode = document.body.dataset.mode;
  const panel = mode ? document.querySelector<HTMLElement>(`[data-mode-panel="${mode}"]`) : null;
  const tool = panel?.querySelector<HTMLElement>('textarea, input, select')
    ?? panel?.querySelector<HTMLElement>('button');
  tool?.focus({ preventScroll: true });
}

/**
 * The mark's tap. With a menu open, it closes the menu and hands over the
 * open mode's tool. With none open, it opens Spw (if no mode is open) and the
 * menu.
 */
function setDepth(depth: string): void {
  document.body.dataset.interfaceDepth = depth;
  refreshKeystrokeStates();
  syncFocalActions();
}

function closeMenus(): void {
  setDepth(isSpwashiMinimalismEnabled() ? MINIMALISM_OPTION : STANDARD_OPTION);
}

/** → : into the tool, its default activation: the last tool if none is open. */
function handOverTool(): void {
  if (!document.body.dataset.mode) setDocumentMode(getLastTool());
  closeMenus();
  activateTool();
  requestAnimationFrame(restFocalPoint);
}

/** The tap: toggle the tool. A menu closes and the tool returns; an open tool is put away; with none, the last tool comes back. */
function toggleTool(): void {
  const mode = document.body.dataset.mode || '';
  if (isMenuOpen()) closeMenus();
  else if (mode) {
    setLastTool(mode);
    setDocumentMode(null);
  } else setDocumentMode(getLastTool());
  // A tap shows or hides the tool; → is the way in, so focus stays here.
  focalPointElement?.focus({ preventScroll: true });
  requestAnimationFrame(restFocalPoint);
}

/** ↓ : the primary menu ([...]). The tool steps back while it is open, and its handle rests at home. */
function openMenu(): void {
  setDepth(HOTKEY_OPTION);
  focalPointElement?.focus({ preventScroll: true });
  requestAnimationFrame(restFocalPoint);
}

export const focalPoint: FocalPointState = {
  x: 0,
  y: 0,
  queuedAction: toggleTool,
  onFocus: () => {},
};

/**
 * Where the mark rests when no hand has placed it: at the bottom-left corner
 * of the open tool, as its handle, so each tool is a tablet held by its
 * corner. Spw rests centered, as a stage; the other tools, and no tool, rest
 * at home above [...].
 */
export function restFocalPoint(): void {
  if (focalPointMeta.placed) return;
  const mode = document.body.dataset.mode;
  const panel = mode ? document.querySelector<HTMLElement>(`[data-mode-panel="${mode}"]`) : null;
  if (mode === 'spw' && panel?.getClientRects().length) {
    const { width, height } = panel.getBoundingClientRect();
    updateFocalPoint({ x: (window.innerWidth - width) / 2, y: (window.innerHeight + height) / 2 }, true);
    return;
  }
  updateFocalPoint(focalHome(), true);
}

// ← : the mode column, on the left edge. It opens as soon as ← crosses its
// line, and the same touch goes on to choose: onto a square lights that mode,
// and up or down from where the column opened steps through the modes from
// the open one. Letting go on a lit mode opens it; letting go with none lit
// leaves the column open; coming back to where the swipe began closes it.
const SLIDE_STEP = 40;
let slide: {
  depthBefore: string;
  anchorY: number;
  startIndex: number;
  mode: string;
} | null = null;

function columnItems(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('#mode-menu li[data-mode-action]')]
    .filter(item => item.getClientRects().length)
    .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
}

function slideModes(event: PointerEvent | null): void {
  document.querySelectorAll<HTMLElement>('#mode-menu li[data-scrub]').forEach(item => delete item.dataset.scrub);
  if (!event) {
    if (slide) setDepth(slide.depthBefore);
    slide = null;
    return;
  }
  if (!slide) {
    const depthBefore = document.body.dataset.interfaceDepth ?? STANDARD_OPTION;
    setDepth(MAIN_MENU_OPTION);
    const open = document.body.dataset.mode || '';
    slide = {
      depthBefore,
      anchorY: event.clientY,
      startIndex: columnItems().findIndex(item => item.dataset.modeAction === open),
      mode: '',
    };
    return;
  }
  const items = columnItems();
  let index = items.findIndex(item => {
    const { left, right, top, bottom } = item.getBoundingClientRect();
    return event.clientX <= right + 16 && event.clientX >= left - 16 && event.clientY >= top && event.clientY <= bottom;
  });
  if (index < 0) {
    // Nothing lights until the finger steps: from the open mode when there is
    // one, else up into the column from its foot.
    const steps = Math.round((event.clientY - slide.anchorY) / SLIDE_STEP);
    const from = slide.startIndex >= 0 ? slide.startIndex : items.length;
    const reachable = steps !== 0 && (slide.startIndex >= 0 || steps < 0);
    index = reachable ? Math.min(items.length - 1, Math.max(0, from + steps)) : -1;
  }
  const lit = index >= 0 ? items[index] : undefined;
  slide.mode = lit?.dataset.modeAction ?? '';
  if (lit) lit.dataset.scrub = '';
}

function chooseSlid(): void {
  const mode = slide?.mode ?? '';
  document.querySelectorAll<HTMLElement>('#mode-menu li[data-scrub]').forEach(item => delete item.dataset.scrub);
  slide = null;
  if (mode) setDocumentMode(mode);
  else setDepth(MAIN_MENU_OPTION);
  focalPointElement?.focus({ preventScroll: true });
}

let carryOffset = { x: 0, y: 0 };

/** Held or carried: the handle and its tool show they are in hand. */
const grip = {
  start: () => {
    document.body.dataset.handle = 'gripped';
  },
  end: () => {
    delete document.body.dataset.handle;
  },
};

/**
 * The focal mark is the handle of the open tool, and a swipe points at where
 * the thing it opens lives: left to the mode column on the left edge, down to
 * the primary menu below it, right into the tool; up adds a node where the
 * swipe lets go, named in place. A tap toggles the tool; a hold grips it, and
 * moving carries it.
 */
export const focalGestures: GestureMap = {
  surface: 'focal mark',
  tap: () => focalNextAction().label,
  grip,
  swipe: {
    left: { name: () => 'modes', track: slideModes, act: chooseSlid },
    down: {
      name: () => (document.body.dataset.interfaceDepth === HOTKEY_OPTION ? '' : 'primary menu'),
      act: openMenu,
    },
    right: { name: () => `${document.body.dataset.mode || getLastTool()} tool`, act: handOverTool },
    up: {
      name: () => 'new node',
      act: (event) => {
        if (event) addEditableNode(event.clientX, event.clientY);
      },
    },
  },
  place: {
    // Carried from wherever it was gripped: the handle keeps its offset from
    // the finger, so the slot or the mark does not jump to it.
    start: (event) => {
      focalPointMeta.placed = true;
      carryOffset = { x: focalPoint.x - event.clientX, y: focalPoint.y - event.clientY };
      document.body.dataset.handle = 'carrying';
    },
    move: (event) => updateFocalPoint({ x: event.clientX + carryOffset.x, y: event.clientY + carryOffset.y }, true),
  },
};

/** Show the focal mark's compass on request (the [...] menu's gestures row). */
export function teachFocalGestures(): void {
  initFocalSquare();
  if (focalPointElement) showCompass(focalPointElement, focalGestures, 2600);
}

export function isMenuOpen(): boolean {
  const depth = document.body.dataset.interfaceDepth;
  return depth === HOTKEY_OPTION || depth === MAIN_MENU_OPTION;
}

/** Home: just above the [...] box, inset from the canvas frame's left edge. */
export function focalHome(): FocalPointPosition {
  const frame = document.querySelector('#simulation')?.getBoundingClientRect();
  const keys = document.querySelector('#hotkey-menu-toggle')?.getBoundingClientRect();
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const { halfWidth, halfHeight } = getFocalElementBounds();
  return {
    x: (frame?.left ?? 0) + rem * 0.75 + halfWidth,
    y: (keys?.top ?? window.innerHeight) - rem * 0.75 - halfHeight,
  };
}

export function isFocalPointHome(): boolean {
  return !focalPointMeta.placed;
}

export function homeFocalPoint(): void {
  focalPointMeta.placed = false;
  updateFocalPoint(focalHome(), true);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function getFocalElementBounds(): { halfWidth: number; halfHeight: number } {
  const rect = focalPointElement?.getBoundingClientRect();
  return {
    halfWidth: (rect?.width ?? 44) / 2,
    halfHeight: (rect?.height ?? 44) / 2,
  };
}

function syncFocalPointElement(): void {
  if (!focalPointElement) {
    return;
  }

  const x = Math.round(focalPoint.x);
  const y = Math.round(focalPoint.y);
  focalPointElement.dataset.focalLabel = `${x},${y}`;
  syncFocalActions();
}

function nudgeFocalPoint(dx: number, dy: number): void {
  const home = focalHome();
  const currentX = focalPoint.fx ?? focalPoint.x ?? home.x;
  const currentY = focalPoint.fy ?? focalPoint.y ?? home.y;
  focalPointMeta.placed = true;
  updateFocalPoint({ x: currentX + dx, y: currentY + dy }, true);
}

export function initFocalSquare(): void {
  if (!focalPointElement) {
    focalPointElement = document.querySelector<HTMLElement>('#focal-square');
    if (!focalPointElement) return;

    const prevFocalPoint = getSpwashiItem('focalPoint', 'focal.root');
    if (
      prevFocalPoint
      && typeof prevFocalPoint === 'object'
      && 'placed' in prevFocalPoint
      && prevFocalPoint.placed === true
      && typeof (prevFocalPoint as StoredFocalPoint).x === 'number'
      && typeof (prevFocalPoint as StoredFocalPoint).y === 'number'
    ) {
      focalPointMeta.placed = true;
      updateFocalPoint(prevFocalPoint as StoredFocalPoint, true);
    } else {
      updateFocalPoint(focalHome(), true);
    }
    window.addEventListener('resize', () => {
      if (focalPointMeta.placed) updateFocalPoint({ x: focalPoint.x, y: focalPoint.y }, true);
      else restFocalPoint();
    });

    // Tap, hold, swipe and hold-then-drag (gestures.ts); a tap is the click.
    attachGestures(focalPointElement, focalGestures);
    registerGestureKinds(gestureKinds(focalGestures));
    focalPointElement.onclick = () => focalPoint.queuedAction();

    // The larger square is the tool's slot: the space the open tool fills.
    // Empty, it answers the handle's gestures as a thumb-sized target; once a
    // tool fills it, the tool's own controls take every touch.
    const slot = document.querySelector<HTMLElement>('#mode-container');
    if (slot) {
      const empty = (event: Event) => event.target === slot && !document.body.dataset.mode;
      attachGestures(slot, { ...focalGestures, accept: empty });
      slot.addEventListener('click', (event) => {
        if (empty(event)) focalPoint.queuedAction();
      });
    }
    focalPointElement.onfocus = () => focalPoint.onFocus();
    focalPointElement.onkeydown = (event: KeyboardEvent) => {
      const step = event.shiftKey ? 48 : 16;

      switch (event.key) {
        case "ArrowLeft":
          event.preventDefault();
          nudgeFocalPoint(-step, 0);
          return;
        case "ArrowRight":
          event.preventDefault();
          nudgeFocalPoint(step, 0);
          return;
        case "ArrowUp":
          event.preventDefault();
          nudgeFocalPoint(0, -step);
          return;
        case "ArrowDown":
          event.preventDefault();
          nudgeFocalPoint(0, step);
          return;
        case "Enter":
        case " ":
          event.preventDefault();
          focalPoint.queuedAction();
          return;
        case "Escape": {
          const spwInput = document.querySelector<HTMLTextAreaElement>('#spw-parse-field');
          if (!spwInput) {
            return;
          }
          event.preventDefault();
          spwInput.focus({ preventScroll: true });
          return;
        }
      }
    };
  }

  syncFocalPointElement();
}

export function focusFocalSquare(): void {
  initFocalSquare();
  if (focalPointElement?.dataset.focalStatus === 'inactive') {
    focalPointElement.dataset.focalStatus = 'active';
  }
  focalPointElement?.focus({ preventScroll: true });
}

/**
 * The focal mark item: a moved mark comes home; a mark at home takes focus; a
 * mark already home and focused stays as it is and shows what could be next.
 */
export function reorientFocalPoint(): void {
  if (!isFocalPointHome()) homeFocalPoint();
  else if (focalPointElement && document.activeElement === focalPointElement) {
    teachFocalGestures();
    return;
  }
  focusFocalSquare();
}

export function updateFocalPoint({ x, y }: FocalPointPosition, fix = false): void {
  const { halfWidth, halfHeight } = getFocalElementBounds();
  const clampedX = clamp(x, halfWidth, window.innerWidth - halfWidth);
  const clampedY = clamp(y, halfHeight, window.innerHeight - halfHeight);

  focalPoint.x = clampedX;
  focalPoint.y = clampedY;
  if (fix) {
    focalPoint.fx = clampedX;
    focalPoint.fy = clampedY;
  }
  document.documentElement.style.setProperty('--focal-x', `${clampedX}px`);
  document.documentElement.style.setProperty('--focal-y', `${clampedY}px`);
  setSpwashiItem(
    'focalPoint',
    { x: clampedX, y: clampedY, fx: clampedX, fy: clampedY, placed: focalPointMeta.placed },
    'focal.root',
  );
  syncFocalPointElement();
}

export function attachFocalPointToElementPosition(element: Element): void {
  const { x, y, width, height } = element.getBoundingClientRect();
  const focalX = x + width;
  const focalY = y + height;
  if (focalPoint.fx === undefined || focalPoint.fy === undefined) {
    updateFocalPoint({ x: focalX, y: focalY });
  }
}
