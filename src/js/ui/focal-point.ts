import { setDocumentMode } from "../modes";
import { getSpwashiItem, setSpwashiItem } from "../spwashi/storage";
import { focalNextAction, syncFocalActions } from "./focal-actions";
import { isSpwashiMinimalismEnabled } from "../spwashi/ui";
import { refreshKeystrokeStates } from "./keystroke-states";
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

type ConsentState = {
  interested: boolean | null
  revoke: () => void
};

let focalPointElement: HTMLElement | null;

const focalPointMeta = {
  ready: true,
  dragging: false,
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
export const focalPoint: FocalPointState = {
  x: 0,
  y: 0,
  queuedAction: () => {
    if (focalNextAction().verb === 'tool') {
      document.body.dataset.interfaceDepth = isSpwashiMinimalismEnabled() ? MINIMALISM_OPTION : STANDARD_OPTION;
      activateTool();
      syncFocalActions();
      return;
    }
    if (!document.body.dataset.mode) setDocumentMode('spw');
    document.body.dataset.interfaceDepth = HOTKEY_OPTION;
    refreshKeystrokeStates();
    syncFocalActions();
    // Opening a mode may have focused its tool; while the menu is open, focus
    // stays on the mark, so the next tap or Enter hands the tool over.
    focalPointElement?.focus({ preventScroll: true });
  },
  onFocus: () => {},
};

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

function consentEngagement(
  timeout: number,
  onInterest?: () => void,
  onRevoke?: () => void,
): ConsentState {
  if (!focalPointElement) {
    return {
      interested: false,
      revoke: () => {},
    };
  }
  focalPointElement.classList.add('consent-to-engage');

  const consent: ConsentState = { interested: null, revoke: () => {} };
  const timer = setTimeout(() => {
    focalPointElement?.classList.replace('consent-to-engage', 'consented-to-engage');
    consent.interested = true;
    onInterest?.();
  }, timeout);

  consent.revoke = () => {
    clearTimeout(timer);
    focalPointElement?.classList.remove('consented-to-engage', 'consent-to-engage');
    consent.interested = false;
    onRevoke?.();
  };

  return consent;
}

function onMouseDownHandler(event: MouseEvent): void {
  event.preventDefault();
  focalPointMeta.dragging = false;
  const consent = consentEngagement(100);

  const onMouseMove = (mouseEvent: MouseEvent) => {
    if (!consent.interested) return;
    mouseEvent.preventDefault();
    focalPointMeta.dragging = true;
    focalPointMeta.placed = true;
    updateFocalPoint({ x: mouseEvent.clientX, y: mouseEvent.clientY }, true);
  };

  const onMouseUp = (mouseEvent: MouseEvent) => {
    mouseEvent.preventDefault();
    consent.revoke();
    focalPointMeta.ready = true;
    removeMouseHandlers();
  };

  document.documentElement.onmousemove = onMouseMove;
  document.documentElement.onmouseup = onMouseUp;
}

function onTouchStartHandler(event: TouchEvent): void {
  event.preventDefault();
  focalPointMeta.dragging = false;
  const consent = consentEngagement(300);

  const onTouchMove = (touchEvent: TouchEvent) => {
    if (!consent.interested) return;
    const touch = touchEvent.touches[0];
    if (!touch) return;
    touchEvent.preventDefault();
    focalPointMeta.dragging = true;
    focalPointMeta.placed = true;
    updateFocalPoint({ x: touch.clientX, y: touch.clientY }, true);
  };

  const onTouchEnd = (touchEvent: TouchEvent) => {
    touchEvent.preventDefault();
    if (!consent.interested) focalPointMeta.ready = true;
    consent.revoke();
    removeTouchHandlers();
  };

  document.documentElement.ontouchmove = onTouchMove;
  document.documentElement.ontouchend = onTouchEnd;
}

function removeMouseHandlers(): void {
  document.documentElement.onmousemove = null;
  document.documentElement.onmouseup = null;
}

function removeTouchHandlers(): void {
  document.documentElement.ontouchmove = null;
  document.documentElement.ontouchend = null;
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
      else updateFocalPoint(focalHome(), true);
    });

    focalPointElement.onmousedown = onMouseDownHandler;
    focalPointElement.ontouchstart = onTouchStartHandler;
    focalPointElement.onclick = () => {
      if (focalPointMeta.dragging) {
        focalPointMeta.dragging = false;
        return;
      }
      if (!focalPointMeta.ready) return;
      focalPoint.queuedAction();
    };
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

/** The focal mark item: a moved mark comes home; a mark at home takes focus. */
export function reorientFocalPoint(): void {
  if (!isFocalPointHome()) homeFocalPoint();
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
