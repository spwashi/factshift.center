import { setDocumentMode } from "../modes";
import { getSpwashiItem, setSpwashiItem } from "../spwashi/storage";
import { focalNextAction, getLastTool, handleTapLabel, setLastTool, syncFocalActions } from "./focal-actions";
import { addEditableNode } from "../simulation/editable-node";
import { getSelectedNodes } from "../simulation/selection";
import { isSpwashiMinimalismEnabled } from "../spwashi/ui";
import { refreshKeystrokeStates } from "./keystroke-states";
import { attachGestures, gestureKinds, type GestureMap } from "./gestures";
import { initToolWindows, syncLensDirection, toolWindowLimits, turnToward } from './tool-window';
import { initLensPinch } from '../simulation/pinch';
import { canStep, endSlide, enterTool, hasStepped, initToolSteps, pressStepped, slideTool, stepName, stepToMenu, stepTool } from './tool-steps';
import { getHeldLine } from '../modes/spw/held-line';
import { selectionAsLine } from '../simulation/selection-line';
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
let lensElement: HTMLElement | null = null;
const LENS_KEY = 'factshift.lens';

const focalPointMeta = {
  // Placed by a hand (drag or arrow keys). Only a placed mark is remembered;
  // otherwise it keeps its home as the page changes size.
  placed: false,
};

/** Bring the open mode's tool to hand: its first field, or its first control. */
/**
 * The tool's submit: what → on the lens does. Spw runs its prompt; another
 * tool presses its marked submit (data-submit), else its first button.
 */
/**
 * What → fills an empty Spw prompt with: the selection as a line, else the
 * held line; empty when there is neither.
 */
function spwFill(): string {
  return selectionAsLine() || getHeldLine() || '';
}

const spwPrompt = () => document.querySelector<HTMLTextAreaElement>('#spw-parse-field');

function submitTool(): void {
  const mode = document.body.dataset.mode;
  if (!mode) {
    setDocumentMode(getLastTool());
    return;
  }
  // Spw: an empty prompt is filled first (the keyboard stays down); with
  // text in it, → runs it.
  const prompt = mode === 'spw' ? spwPrompt() : null;
  if (prompt && !prompt.value.trim()) {
    const line = spwFill();
    if (line) {
      prompt.value = line;
      prompt.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
  }
  const panel = document.querySelector<HTMLElement>(`[data-mode-panel="${mode}"]`);
  const submit = panel?.querySelector<HTMLButtonElement>('#parse-spw, [data-submit]')
    ?? panel?.querySelector<HTMLButtonElement>('button');
  submit?.click();
}

/** The lens's tap: press a stepped control; else open the tool (keyboard down), or, open, prime it (its field in focus). */
function lensTap(): void {
  if (pressStepped()) {
    syncFocalActions();
    return;
  }
  if (isMenuOpen()) closeMenus();
  if (!document.body.dataset.mode) {
    setDocumentMode(getLastTool());
    focalPointElement?.focus({ preventScroll: true });
  } else if (!enterTool()) {
    // Enter the tool at the control nearest the nub (tool-steps.ts).
    activateTool();
  }
  syncFocalActions();
}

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

/**
 * The handle's tap: toggle the tool. A menu closes and the tool returns; an
 * open tool is put away; with none, the last tool comes back. The lens shows
 * or hides from the [...] menu's interface row.
 */
function toggleTool(): void {
  const mode = document.body.dataset.mode || '';
  if (isMenuOpen()) closeMenus();
  else if (mode) {
    setLastTool(mode);
    setDocumentMode(null);
  } else setDocumentMode(getLastTool());
  // A tap shows or hides the tool; → is the way in, so focus stays here.
  focalPointElement?.focus({ preventScroll: true });
  syncFocalActions();
  requestAnimationFrame(restFocalPoint);
}

/** ↓ : the primary menu ([...]). The tool steps back while it is open, and its handle rests at home. */
function openMenu(): void {
  setDepth(HOTKEY_OPTION);
  focalPointElement?.focus({ preventScroll: true });
  requestAnimationFrame(restFocalPoint);
}

/**
 * The lens shows on every load. Hidden from the menu, it stays hidden for
 * this visit only; a choice kept from when the handle's tap hid it is let go.
 */
function forgetLensChoice(): void {
  try {
    localStorage.removeItem(LENS_KEY);
  } catch {
    // A private window kept nothing.
  }
}

/** The menu's lens row: show or hide the lens, the tool's gesture surface. */
export function toggleLens(show = Boolean(lensElement?.hidden)): void {
  if (!lensElement) return;
  lensElement.hidden = !show;
  syncFocalActions();
}

export function isLensShown(): boolean {
  return Boolean(lensElement && !lensElement.hidden);
}

export const focalPoint: FocalPointState = {
  x: 0,
  y: 0,
  queuedAction: toggleTool,
  onFocus: () => {},
};

/**
 * Where the handle rests when no hand has placed it: home, above [...]. It
 * does not move when a tool opens or closes; the window opens from it. A
 * handle carried somewhere (Spw centered, as a stage) stays there.
 */
export function restFocalPoint(): void {
  if (focalPointMeta.placed) return;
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

/** A ← let go: the tool it lit opens; with none lit, the steps go to the tool menu, at the open tool. */
function chooseSlid(): void {
  const mode = slide?.mode ?? '';
  document.querySelectorAll<HTMLElement>('#mode-menu li[data-scrub]').forEach(item => delete item.dataset.scrub);
  slide = null;
  if (mode) setDocumentMode(mode);
  else stepToMenu();
  focalPointElement?.focus({ preventScroll: true });
}

let carryOffset = { x: 0, y: 0 };

/**
 * The lens by keyboard, the same moves as its swipes: the arrows step through
 * the tool's levels (tool-steps.ts), ← from nothing to the tool menu; with
 * nothing to step through, ↓ is the primary menu and ↑ a new node at the lens;
 * Enter or Space is the tap; Escape returns to the handle.
 */
function lensKeys(event: KeyboardEvent): void {
  const at = lensElement?.getBoundingClientRect();
  switch (event.key) {
    case 'ArrowLeft': {
      event.preventDefault();
      if (hasStepped()) stepTool('left');
      else stepToMenu();
      return;
    }
    case 'ArrowDown':
      event.preventDefault();
      if (canStep()) stepTool('down');
      else openMenu();
      return;
    case 'ArrowRight':
      event.preventDefault();
      if (hasStepped()) stepTool('right');
      else submitTool();
      return;
    case 'ArrowUp':
      event.preventDefault();
      if (canStep()) stepTool('up');
      else if (at) addEditableNode(at.left + at.width / 2, at.top - 24);
      return;
    case 'Enter':
    case ' ':
      event.preventDefault();
      lensTap();
      return;
    case 'Escape':
      event.preventDefault();
      focalPointElement?.focus({ preventScroll: true });
      return;
  }
}

/**
 * Desktop (a pointer that hovers and is fine: a trackpad or a mouse): an open
 * tool window's edges are grab bands. Hover lights the edge under the
 * pointer; a drag from it carries the window, its handle keeping the
 * pointer's offset. The bands lie in the window's padding.
 */
const EDGE_BAND = 10;

function edgeOf(panel: HTMLElement, x: number, y: number): string {
  const r = panel.getBoundingClientRect();
  if (x - r.left < EDGE_BAND) return 'left';
  if (r.right - x < EDGE_BAND) return 'right';
  if (y - r.top < EDGE_BAND) return 'top';
  if (r.bottom - y < EDGE_BAND) return 'bottom';
  return '';
}

function initWindowEdges(host: HTMLElement): void {
  if (!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return;
  let carrying = false;
  const clear = () => host.querySelectorAll<HTMLElement>(':scope > section[data-edge]').forEach(panel => delete panel.dataset.edge);
  host.addEventListener('pointermove', (event) => {
    if (carrying || event.pointerType === 'touch') return;
    const panel = (event.target as Element | null)?.closest<HTMLElement>('#mode-container > section');
    clear();
    if (!panel) return;
    const edge = edgeOf(panel, event.clientX, event.clientY);
    if (edge) panel.dataset.edge = edge;
  });
  host.addEventListener('pointerleave', clear);
  host.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch' || event.button !== 0) return;
    const panel = (event.target as Element | null)?.closest<HTMLElement>('#mode-container > section');
    if (!panel || !edgeOf(panel, event.clientX, event.clientY)) return;
    event.preventDefault();
    carrying = true;
    panel.setPointerCapture?.(event.pointerId);
    focalPointMeta.placed = true;
    carryOffset = { x: focalPoint.x - event.clientX, y: focalPoint.y - event.clientY };
    document.body.dataset.handle = 'carrying';
    const move = (moved: PointerEvent) => updateFocalPoint({ x: moved.clientX + carryOffset.x, y: moved.clientY + carryOffset.y }, true);
    const end = () => {
      carrying = false;
      delete document.body.dataset.handle;
      refreshKeystrokeStates();
      panel.removeEventListener('pointermove', move);
      panel.removeEventListener('pointerup', end);
      panel.removeEventListener('pointercancel', end);
    };
    panel.addEventListener('pointermove', move);
    panel.addEventListener('pointerup', end);
    panel.addEventListener('pointercancel', end);
  }, true);
}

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
 * The tool is a handle and a lens. The handle is for carrying: any drag moves
 * it (with its lens and its tool) at once, and a tap shows or hides the lens.
 * The lens, the larger square at the handle's corner, is where the tool is
 * used: a tap toggles the tool, and a swipe points at where the thing it opens
 * lives: left to the mode column on the left edge, down to the primary menu,
 * right into the tool; up adds a node where the swipe lets go, named in place.
 */
export const handleGestures: GestureMap = {
  surface: 'handle',
  tap: () => handleTapLabel(),
  dragImmediately: true,
  grip,
  place: {
    // Carried from wherever it was gripped: the handle keeps its offset from
    // the finger, so it does not jump to it.
    start: (event) => {
      focalPointMeta.placed = true;
      carryOffset = { x: focalPoint.x - event.clientX, y: focalPoint.y - event.clientY };
      document.body.dataset.handle = 'carrying';
    },
    move: (event) => updateFocalPoint({ x: event.clientX + carryOffset.x, y: event.clientY + carryOffset.y }, true),
    // A handle moved off its home changes the menu ("reset handle" appears).
    end: () => refreshKeystrokeStates(),
  },
};

export const lensGestures: GestureMap = {
  surface: 'lens',
  tap: () => focalNextAction().label,
  grip,
  // With a tool open, the nub steps through it in levels (tool-steps.ts):
  // the tool menu, the tool's cards, a card's controls. ↑ ↓ within a level (a
  // slide keeps going), → and a tap go in, ← comes back out.
  swipe: {
    left: {
      name: () => (hasStepped() ? stepName('left') : 'tool menu'),
      track: (event) => {
        if (!hasStepped()) slideModes(event);
      },
      act: () => {
        if (hasStepped()) stepTool('left');
        else chooseSlid();
      },
    },
    down: {
      name: () => (canStep() ? stepName('down')
        : document.body.dataset.interfaceDepth === HOTKEY_OPTION ? ''
        : getSelectedNodes().length ? `menu for ${getSelectedNodes().length} selected` : 'primary menu'),
      track: (event) => {
        if (canStep()) slideTool(event, 'down');
      },
      act: () => {
        if (canStep()) endSlide();
        else openMenu();
      },
    },
    right: {
      name: () => (hasStepped() ? stepName('right')
        : document.body.dataset.mode === 'spw' ? (spwPrompt()?.value.trim() || !spwFill() ? 'run' : 'fill')
        : document.body.dataset.mode ? 'submit' : `${getLastTool()} tool`),
      act: () => {
        if (hasStepped()) stepTool('right');
        else submitTool();
      },
    },
    up: {
      name: () => (canStep() ? stepName('up') : 'new node'),
      track: (event) => {
        if (canStep()) slideTool(event, 'up');
      },
      act: (event) => {
        if (canStep()) endSlide();
        else if (event) addEditableNode(event.clientX, event.clientY);
      },
    },
  },
  // Held a moment, the lens carries too.
  get place() {
    return handleGestures.place;
  },
};

/** Show the focal mark's compass on request (the [...] menu's gestures row). */
export function teachFocalGestures(): void {
  initFocalSquare();
  if (lensElement && !lensElement.hidden) showCompass(lensElement, lensGestures, 2600);
  else if (focalPointElement) showCompass(focalPointElement, handleGestures, 2600);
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

    // The handle: a tap shows or hides the lens; any drag carries the tool.
    attachGestures(focalPointElement, handleGestures);
    registerGestureKinds(gestureKinds(handleGestures));
    focalPointElement.onclick = () => focalPoint.queuedAction();

    const windows = document.querySelector<HTMLElement>('#mode-container');
    if (windows) initWindowEdges(windows);
    // A window keeps the size it opened with; one that opened with less room
    // than it needs moves the handle to make room (tool-window.ts).
    initToolWindows();
    // The d-pad's levels ask the page to open the tool menu, let it go, or
    // open a tool from it.
    initToolSteps({
      openMenu: () => setDepth(MAIN_MENU_OPTION),
      closeMenu: closeMenus,
      openTool: (mode) => {
        // A tool may take focus as it opens (reflex's first button); the hand
        // stepping in keeps it, on the lens or the handle.
        const holder = document.activeElement;
        setDocumentMode(mode, false);
        closeMenus();
        if (holder === lensElement || holder === focalPointElement) (holder as HTMLElement).focus({ preventScroll: true });
      },
    });
    window.addEventListener('tool-window-open', () => updateFocalPoint({ x: focalPoint.x, y: focalPoint.y }, focalPointMeta.placed));

    // The lens: the tool's gesture surface, at the handle's corner.
    lensElement = document.querySelector<HTMLElement>('#tool-lens');
    if (lensElement) {
      forgetLensChoice();
      lensElement.hidden = false;
      attachGestures(lensElement, lensGestures);
      // A pinch from the lens zooms the camera (pinch.ts).
      initLensPinch(lensElement);
      registerGestureKinds(gestureKinds(lensGestures));
      lensElement.addEventListener('click', () => lensTap());
      // With a window open, the lens sits on the window's top-right corner
      // (tool-window.ts), out of the tool's way.
      lensElement.addEventListener('keydown', lensKeys);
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
  queueMicrotask(refreshKeystrokeStates);
  if (!isFocalPointHome()) homeFocalPoint();
  else if (focalPointElement && document.activeElement === focalPointElement) {
    teachFocalGestures();
    return;
  }
  focusFocalSquare();
}

export function updateFocalPoint({ x, y }: FocalPointPosition, fix = false): void {
  const { halfWidth, halfHeight } = getFocalElementBounds();
  // With a window open, the handle stops where the window would cross the
  // screen's edge: the window keeps its size. Carried across the middle, the
  // window first turns to face it from the other side (tool-window.ts).
  turnToward(x, y);
  const limits = toolWindowLimits();
  const within = (value: number, low: number, high: number, lowLimit = -Infinity, highLimit = Infinity) => {
    const lo = Math.max(low, lowLimit);
    const hi = Math.min(high, highLimit);
    return lo <= hi ? clamp(value, lo, hi) : clamp(value, low, high);
  };
  const clampedX = within(x, halfWidth, window.innerWidth - halfWidth, limits?.minX, limits?.maxX);
  const clampedY = within(y, halfHeight, window.innerHeight - halfHeight, limits?.minY, limits?.maxY);

  focalPoint.x = clampedX;
  focalPoint.y = clampedY;
  if (fix) {
    focalPoint.fx = clampedX;
    focalPoint.fy = clampedY;
  }
  document.documentElement.style.setProperty('--focal-x', `${clampedX}px`);
  document.documentElement.style.setProperty('--focal-y', `${clampedY}px`);
  syncLensDirection(clampedX, clampedY);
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
