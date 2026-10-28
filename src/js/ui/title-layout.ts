// The title is held where a screenshot wants it. Some titles are long, and the
// hash beside them (#title-md5) is what a screenshot keeps, so the title can
// be made smaller, moved, and set on one line:
//
//   pinch the title        resize it a little (and move it with the fingers);
//                          a trackpad's pinch over it resizes it too
//   drag its left edge     out (left) to one line, in (right) to wrapping; it
//                          snaps past a short distance, either way, in one drag
//   double-tap the square  (#main-wonder-button, behind the title) put it back:
//                          its size, its place, its wrapping
//
// The keyboard has the same moves while the title holds focus: Alt+↑ and
// Alt+↓ resize it, Alt+← one line, Alt+→ wrapping, Alt+0 puts it back.
// The layout is kept in this browser, so a screenshot can be taken again.
import { closeTitleEditor } from "./h1";

const KEY = "factshift.title";
const MIN_SCALE = 0.5;
const MAX_SCALE = 1.6;
// How near the left edge a press takes the edge (wider for a finger), and how
// far a drag goes before it snaps.
const EDGE_FINE = 10;
const EDGE_TOUCH = 20;
const SNAP = 24;
const DOUBLE_TAP_MS = 320;
const CLICK_WINDOW_MS = 350;

interface TitleLayout {
  scale: number;
  x: number;
  y: number;
  oneLine: boolean;
}

const HOME: TitleLayout = { scale: 1, x: 0, y: 0, oneLine: false };
let layout: TitleLayout = { ...HOME };

function read(): TitleLayout {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<TitleLayout> | null;
    return kept ? { ...HOME, ...kept } : { ...HOME };
  } catch {
    return { ...HOME };
  }
}

function keep(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(layout));
  } catch {
    // A private window keeps nothing; the layout holds for this visit.
  }
}

function apply(title: HTMLElement): void {
  title.style.setProperty("--title-scale", String(layout.scale));
  title.style.setProperty("--title-x", `${layout.x}px`);
  title.style.setProperty("--title-y", `${layout.y}px`);
  title.toggleAttribute("data-title-one-line", layout.oneLine);
  title.toggleAttribute("data-title-moved", layout.scale !== 1 || layout.x !== 0 || layout.y !== 0 || layout.oneLine);
}

function set(title: HTMLElement, next: Partial<TitleLayout>): void {
  layout = { ...layout, ...next };
  layout.scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, layout.scale));
  apply(title);
  keep();
}

function buzz(): void {
  try {
    navigator.vibrate?.(8);
  } catch {
    // Not every device can.
  }
}

/** Put the title back: its size, its place, its wrapping. */
export function resetTitleLayout(): void {
  const title = document.querySelector<HTMLElement>("h1");
  if (!title) return;
  set(title, { ...HOME });
}

const distance = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const midpoint = (a: { x: number; y: number }, b: { x: number; y: number }) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

export function initTitleLayout(title: HTMLElement): void {
  if (title.dataset.titleLayout) return;
  title.dataset.titleLayout = "";
  layout = read();
  apply(title);
  // The title takes its own touches: a pinch on it is not the page's zoom.
  title.style.touchAction = "none";

  let suppressClickUntil = 0;
  const pointers = new Map<number, { x: number; y: number }>();
  let pinch: { startDistance: number; startMid: { x: number; y: number }; from: TitleLayout } | null = null;
  let edge: { id: number; startX: number; startOneLine: boolean; moved: boolean } | null = null;

  const nearLeftEdge = (event: PointerEvent) => {
    const box = title.getBoundingClientRect();
    const reach = event.pointerType === "touch" ? EDGE_TOUCH : EDGE_FINE;
    return event.clientX - box.left <= reach;
  };

  title.addEventListener("pointerdown", (event) => {
    if ((event.target as Element).closest("form")) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      edge = null;
      delete title.dataset.titleEdge;
      pinch = { startDistance: Math.max(distance(a, b), 1), startMid: midpoint(a, b), from: { ...layout } };
      return;
    }
    if (pointers.size === 1 && event.button === 0 && nearLeftEdge(event)) {
      edge = { id: event.pointerId, startX: event.clientX, startOneLine: layout.oneLine, moved: false };
      title.dataset.titleEdge = "held";
      title.setPointerCapture?.(event.pointerId);
      event.preventDefault();
    }
  });

  title.addEventListener("pointermove", (event) => {
    if (pointers.has(event.pointerId)) pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinch && pointers.size >= 2) {
      const [a, b] = [...pointers.values()];
      const mid = midpoint(a, b);
      set(title, {
        scale: pinch.from.scale * (distance(a, b) / pinch.startDistance),
        x: pinch.from.x + (mid.x - pinch.startMid.x),
        y: pinch.from.y + (mid.y - pinch.startMid.y),
      });
      return;
    }
    if (edge && event.pointerId === edge.id) {
      // Out past the snap, one line; in past it, wrapping; between, as it was.
      const dx = event.clientX - edge.startX;
      if (Math.abs(dx) > 6) edge.moved = true;
      const oneLine = dx <= -SNAP ? true : dx >= SNAP ? false : edge.startOneLine;
      if (oneLine !== layout.oneLine) {
        set(title, { oneLine });
        buzz();
      }
    }
  });

  const lift = (event: PointerEvent) => {
    pointers.delete(event.pointerId);
    if (pinch && pointers.size < 2) {
      pinch = null;
      suppressClickUntil = performance.now() + CLICK_WINDOW_MS;
    }
    if (edge && event.pointerId === edge.id) {
      // A press on the edge that did not move is a tap on the title.
      if (edge.moved) suppressClickUntil = performance.now() + CLICK_WINDOW_MS;
      edge = null;
      delete title.dataset.titleEdge;
    }
  };
  title.addEventListener("pointerup", lift);
  title.addEventListener("pointercancel", lift);

  // A pinch or an edge drag is not a tap: the click its release brings does
  // not open the title's editor.
  title.addEventListener("click", (event) => {
    if (performance.now() > suppressClickUntil) return;
    suppressClickUntil = 0;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  // Hovered near the left edge (a trackpad or a mouse), the edge lights.
  title.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch" || edge) return;
    if (nearLeftEdge(event)) title.dataset.titleEdge = "near";
    else if (title.dataset.titleEdge === "near") delete title.dataset.titleEdge;
  });
  title.addEventListener("pointerleave", () => {
    if (title.dataset.titleEdge === "near") delete title.dataset.titleEdge;
  });

  // A trackpad's pinch is a wheel with ctrl: over the title, it resizes it.
  title.addEventListener("wheel", (event) => {
    if (!event.ctrlKey) return;
    event.preventDefault();
    set(title, { scale: layout.scale * Math.exp(-event.deltaY / 200) });
  }, { passive: false });

  // The keyboard: Alt with the arrows, while the title holds focus.
  title.addEventListener("keydown", (event) => {
    if (!event.altKey || event.target !== title) return;
    const step: Partial<Record<string, () => void>> = {
      ArrowUp: () => set(title, { scale: layout.scale * 1.1 }),
      ArrowDown: () => set(title, { scale: layout.scale / 1.1 }),
      ArrowLeft: () => set(title, { oneLine: true }),
      ArrowRight: () => set(title, { oneLine: false }),
      "0": () => set(title, { ...HOME }),
    };
    const move = step[event.key];
    if (!move) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    move();
  }, true);

  // Two taps on the square behind the title put it back. The first tap still
  // opens the title's editor, as it always has; the second closes it again.
  const square = document.querySelector<HTMLElement>("#main-wonder-button");
  let lastTap = 0;
  square?.addEventListener("click", (event) => {
    const now = performance.now();
    if (now - lastTap > DOUBLE_TAP_MS) {
      lastTap = now;
      return;
    }
    lastTap = 0;
    event.preventDefault();
    event.stopImmediatePropagation();
    closeTitleEditor();
    set(title, { ...HOME });
    buzz();
  }, true);
}
