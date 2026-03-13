import { setDocumentMode } from "../modes";
import { getSpwashiItem, setSpwashiItem } from "../spwashi/storage";

type FocalPointPosition = {
  x: number
  y: number
};

type StoredFocalPoint = FocalPointPosition & {
  fx?: number
  fy?: number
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
};

export const focalPoint: FocalPointState = {
  x: 0,
  y: 0,
  queuedAction: () => {
    const mode = getSpwashiItem('mode', 'focal.root');
    if (typeof mode === 'string' || mode === null || mode === undefined) {
      setDocumentMode(mode);
    }
  },
  onFocus: () => {},
};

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
  const mode = getSpwashiItem('mode', 'focal.root');
  const modeLabel = typeof mode === 'string' && mode ? mode : 'current mode';
  const status = focalPointElement.dataset.focalStatus === 'inactive'
    ? 'inactive'
    : 'active';

  focalPointElement.textContent = '◎';
  focalPointElement.dataset.focalLabel = `${x},${y}`;
  focalPointElement.setAttribute(
    'aria-label',
    `Focal control at ${x}, ${y}. Arrow keys move it. Enter reopens ${modeLabel}. Status: ${status}.`,
  );
  focalPointElement.setAttribute(
    'title',
    `Focal ${x}, ${y} · ${status} · Arrow keys move · Enter reopens ${modeLabel}`,
  );
}

function nudgeFocalPoint(dx: number, dy: number): void {
  const currentX = focalPoint.fx ?? focalPoint.x ?? window.innerWidth * 0.2;
  const currentY = focalPoint.fy ?? focalPoint.y ?? window.innerHeight * 0.75;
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
      && 'x' in prevFocalPoint
      && 'y' in prevFocalPoint
      && typeof prevFocalPoint.x === 'number'
      && typeof prevFocalPoint.y === 'number'
    ) {
      updateFocalPoint(prevFocalPoint as StoredFocalPoint, true);
    }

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
    { x: clampedX, y: clampedY, fx: clampedX, fy: clampedY },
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
