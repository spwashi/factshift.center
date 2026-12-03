// One gesture grammar, read the same way on every surface, meaning what each
// tool makes it mean:
//
//   tap              act: the thing this surface is for (the native click)
//   hold             grip: the surface shows it is held, ready to carry
//   swipe ← →        choose: step to a neighbor (which mode, which tool, which line)
//   swipe ↑ ↓        reach: more or less of it (open, close, stronger, weaker)
//   hold, then drag  place: move it
//
// A swipe lights the surface's edge on its side once it would land, and coming
// back to where it started takes it back. Words live in the hold card only:
// the result of a swipe (the mode, the menu, the tool) is its own answer.
//
// Every activation ends an arc: it changes something to decide with, or it
// meets the reader with the same state and shows the card, what could be
// next from here. A swipe taken back is the reader's own decision and stays
// quiet.
import { hideCompass, previewCompass, showCompass } from "./gesture-compass";
import { markGestureFound } from "./gesture-found";

export type Direction = "left" | "right" | "up" | "down";

export interface SwipeAction {
  /** Where the swipe lands, as a noun; empty when it lands nowhere. */
  name: () => string;
  /** Land: the last pointer event is passed for actions that slide (track). */
  act: (event?: PointerEvent) => void;
  /** Follow the finger while this direction would land; null when it stops. */
  track?: (event: PointerEvent | null) => void;
}

export interface GestureMap {
  /** The surface's name, as a noun ("focal mark"). */
  surface: string;
  /** Optional contextual header label for the hold card (falls back to `surface`). */
  surfaceLabel?: () => string;
  /** What a tap does here, as a noun ("menu"), for the compass. */
  tap?: () => string;
  /** A body to move, not a handle to flick: any drag carries it at once. */
  dragImmediately?: boolean;
  holdMs?: () => number;
  /** Whether a touch here is this map's (a slot answers only when empty). */
  accept?: (event: Event) => boolean;
  /** Held: the surface shows it is gripped, until it is let go. */
  grip?: { start: () => void; end: () => void };
  swipe?: Partial<Record<Direction, SwipeAction>>;
  place?: {
    start?: (event: PointerEvent) => void;
    move: (event: PointerEvent) => void;
    end?: (event: PointerEvent) => void;
  };
}

const HOLD_MS = 420;
const MOVE_SLOP = 10;
// A body to move answers the first few pixels, so a drag feels immediate; a
// tap's wobble stays under it.
const DRAG_SLOP = 3;
/** How far a swipe travels before it locks and, on release, lands. */
export const SWIPE_COMMIT = 36;
// A swipe's direction locks once it crosses the line, so a path that drifts
// diagonally keeps the gesture it began; it unlocks only by coming back near
// where it started, which takes the swipe back.
const UNLOCK_WITHIN = SWIPE_COMMIT * 0.6;
// The click a gesture's release may bring follows it closely; a touch swipe
// brings none, so the window closes and the next tap is a tap.
const CLICK_WINDOW_MS = 350;

type Phase = "idle" | "pending" | "swiping" | "held" | "placing";

function directionOf(dx: number, dy: number): Direction {
  if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? "left" : "right";
  return dy < 0 ? "up" : "down";
}

function buzz(): void {
  try {
    navigator.vibrate?.(8);
  } catch {
    // Not every device can.
  }
}

export function attachGestures(element: HTMLElement, map: GestureMap): void {
  if (element.dataset.gestures) return;
  element.dataset.gestures = map.surface;

  let phase: Phase = "idle";
  let startX = 0;
  let startY = 0;
  let pointerId = -1;
  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  let landing: { direction: Direction; action: SwipeAction } | null = null;
  let pastLine = false;
  let locked: Direction | null = null;
  let suppressUntil = 0;
  const suppressClick = () => {
    suppressUntil = performance.now() + CLICK_WINDOW_MS;
  };

  const reset = () => {
    clearTimeout(holdTimer);
    delete element.dataset.gestureLanding;
    phase = "idle";
    landing = null;
    pastLine = false;
    locked = null;
    pointerId = -1;
  };

  element.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || phase !== "idle") return;
    if (map.accept && !map.accept(event)) return;
    phase = "pending";
    pointerId = event.pointerId;
    startX = event.clientX;
    startY = event.clientY;
    element.setPointerCapture?.(event.pointerId);
    holdTimer = setTimeout(() => {
      if (phase !== "pending") return;
      phase = "held";
      buzz();
      markGestureFound(`${map.surface}:hold`);
      map.grip?.start();
      if (map.swipe || map.tap) showCompass(element, map, 2800);
    }, map.holdMs?.() ?? HOLD_MS);
  });

  element.addEventListener("pointermove", (event) => {
    if (event.pointerId !== pointerId) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    const distance = Math.hypot(dx, dy);

    if (phase === "pending" && distance > (map.dragImmediately ? DRAG_SLOP : MOVE_SLOP)) {
      clearTimeout(holdTimer);
      if (map.dragImmediately && map.place) {
        phase = "placing";
        map.grip?.start();
        map.place.start?.(event);
      } else {
        phase = "swiping";
      }
    }
    if (phase === "held" && distance > MOVE_SLOP && map.place) {
      phase = "placing";
      hideCompass();
      map.place.start?.(event);
    }
    if (phase === "placing") {
      event.preventDefault();
      map.place?.move(event);
      return;
    }
    if (phase !== "swiping") return;

    if (locked) {
      if (distance < UNLOCK_WITHIN) {
        landing?.action.track?.(null);
        landing = null;
        locked = null;
        pastLine = false;
        delete element.dataset.gestureLanding;
        hideCompass(0);
        return;
      }
      // Locked: the landing action follows the finger anywhere (a slide).
      landing?.action.track?.(event);
      return;
    }
    if (distance < SWIPE_COMMIT) return;

    // Past the line: the direction locks. A direction that leads somewhere
    // lights the edge on its side and previews where release will land; one
    // that leads nowhere stays locked so it cannot drift into its neighbor.
    const direction = directionOf(dx, dy);
    const action = map.swipe?.[direction];
    const targetName = action?.name() ?? "";
    pastLine = true;
    locked = direction;
    landing = action && targetName ? { direction, action } : null;
    if (landing) {
      element.dataset.gestureLanding = direction;
      previewCompass(element, direction, targetName);
      landing.action.track?.(event);
    }
  });

  const finish = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    clearTimeout(holdTimer);
    if (phase === "swiping") {
      suppressClick();
      if (landing) {
        hideCompass(0);
        landing.action.act(event);
        buzz();
        markGestureFound(`${map.surface}:${landing.direction}`);
      } else if (pastLine) {
        // Nowhere to go that way: the same state, and what could be next.
        showCompass(element, map, 2400);
      }
    } else if (phase === "held") {
      suppressClick();
      map.grip?.end();
    } else if (phase === "placing") {
      suppressClick();
      markGestureFound(`${map.surface}:place`);
      map.place?.end?.(event);
      map.grip?.end();
    } else if (phase === "pending") {
      markGestureFound(`${map.surface}:tap`);
    }
    reset();
  };
  element.addEventListener("pointerup", finish);
  element.addEventListener("pointercancel", (event) => {
    if (event.pointerId !== pointerId) return;
    landing?.action.track?.(null);
    if (phase === "held" || phase === "placing") map.grip?.end();
    hideCompass();
    reset();
  });

  // A tap is the element's own click; a swipe, a hold or a placing is not.
  element.addEventListener("click", (event) => {
    if (performance.now() > suppressUntil) return;
    suppressUntil = 0;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  // A long press is a hold here, not the browser's menu.
  element.addEventListener("contextmenu", (event) => {
    if (!map.accept || map.accept(event)) event.preventDefault();
  });

  // The keyboard's way to learn a surface: the context-menu key, or Shift+F10.
  element.addEventListener("keydown", (event) => {
    if (map.accept && !map.accept(event)) return;
    if (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey)) {
      event.preventDefault();
      markGestureFound(`${map.surface}:hold`);
      showCompass(element, map, 2400);
    }
  });
}

/** The directions a map answers, for the found count. */
export function gestureKinds(map: GestureMap): string[] {
  const kinds = ["tap", "hold", ...Object.keys(map.swipe ?? {})];
  if (map.place) kinds.push("place");
  return kinds.map(kind => `${map.surface}:${kind}`);
}
