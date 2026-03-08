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
  const consent = consentEngagement(100);

  const onMouseMove = (mouseEvent: MouseEvent) => {
    if (!consent.interested) return;
    mouseEvent.preventDefault();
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
  const consent = consentEngagement(300);

  const onTouchMove = (touchEvent: TouchEvent) => {
    if (!consent.interested) return;
    const touch = touchEvent.touches[0];
    if (!touch) return;
    touchEvent.preventDefault();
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
      if (!focalPointMeta.ready) return;
      focalPoint.queuedAction();
    };
    focalPointElement.onfocus = () => focalPoint.onFocus();
  }
}

export function updateFocalPoint({ x, y }: FocalPointPosition, fix = false): void {
  focalPoint.x = x;
  focalPoint.y = y;
  if (fix) {
    focalPoint.fx = x;
    focalPoint.fy = y;
  }
  document.documentElement.style.setProperty('--focal-x', `${x}px`);
  document.documentElement.style.setProperty('--focal-y', `${y}px`);
  setSpwashiItem('focalPoint', { x, y, fx: x, fy: y }, 'focal.root');
}

export function attachFocalPointToElementPosition(element: Element): void {
  const { x, y, width, height } = element.getBoundingClientRect();
  const focalX = x + width;
  const focalY = y + height;
  if (focalPoint.fx === undefined || focalPoint.fy === undefined) {
    updateFocalPoint({ x: focalX, y: focalY });
  }
}
