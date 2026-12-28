// A tool's window is a solid thing. One of its corners is the handle's
// center, and it opens toward the screen's center: the quadrant the handle
// is in picks the corner (from the lower left it opens up and to the right;
// from the upper right, down and to the left). It takes its size from the
// room it has when it opens, and keeps it: carried toward an edge, the
// handle stops before the window would cross it, and the window never
// squeezes. Carried across the screen's middle (past a margin, so it does not
// flicker at the line), the window turns to face the middle again from the
// other side, so the handle can go anywhere with a tool open.
//
// The lens follows the same rule: with no window open, it is a square whose
// corner is the handle's center, opening toward the screen's center and
// turning as the handle crosses the middle. With a window open, it becomes a
// small nub on the window's near horizontal edge, beside the handle, so it
// stays under the thumb and covers none of the tool (focal-square.scss).
//
// Sets on the root: --lens-sx and --lens-sy (where the lens opens: 1 right or
// down, -1 left or up), --window-sx and --window-sy (where the open window
// opened), and --window-w and --window-h (its size). On #mode-container:
// data-open-x and data-open-y, and --window-max-w and --window-max-h (the
// room it had when it opened). Marks the body with data-tool-window while a
// window is open.

import { setDocumentMode } from "../modes";
import { MODE_SIGILS } from "../modes/sigils";

const MARGIN = 0.5; // rem: kept clear between the tool and the screen's edge
const FLOOR_W = 16; // rem: a window with less room than this moves the handle instead
const FLOOR_H = 8;

const rem = (): number => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
// The screen's box. Not innerWidth: on a phone, anything past the edge grows
// the layout viewport, and a window shown for a moment toward the edge would
// change the answer it is shown by.
const screenWidth = (): number => document.documentElement.clientWidth || window.innerWidth;
const screenHeight = (): number => document.documentElement.clientHeight || window.innerHeight;
const focal = (axis: "x" | "y"): number =>
  parseFloat(document.documentElement.style.getPropertyValue(`--focal-${axis}`)) || 0;

/** Toward the screen's center from (x, y): 1 is right or down, -1 left or up. */
function towardCenter(x: number, y: number): { sx: 1 | -1; sy: 1 | -1 } {
  return {
    sx: x <= screenWidth() / 2 ? 1 : -1,
    sy: y >= screenHeight() / 2 ? -1 : 1,
  };
}

/** The open tool's window, when one shows. */
export function openToolWindow(): HTMLElement | null {
  const panels = document.querySelectorAll<HTMLElement>("#mode-container > section");
  for (const panel of panels) if (panel.getClientRects().length) return panel;
  return null;
}

let opened: HTMLElement | null = null;
let openedToward = { sx: 1, sy: -1 };

/**
 * Where the handle may go while a window is open: the window, on the side it
 * opened toward, stays on the screen.
 */
export function toolWindowLimits(): { minX: number; maxX: number; minY: number; maxY: number } | null {
  const panel = openToolWindow();
  if (!panel) return null;
  const { width, height } = panel.getBoundingClientRect();
  const r = rem();
  const side = MARGIN * r;
  const far = MARGIN * r;
  const { sx, sy } = openedToward;
  return {
    minX: sx < 0 ? side + width : -Infinity,
    maxX: sx > 0 ? screenWidth() - side - width : Infinity,
    minY: sy < 0 ? far + height : -Infinity,
    maxY: sy > 0 ? screenHeight() - far - height : Infinity,
  };
}

function orient(container: HTMLElement, { sx, sy }: { sx: number; sy: number }): void {
  container.dataset.openX = sx > 0 ? "right" : "left";
  container.dataset.openY = sy < 0 ? "up" : "down";
  document.documentElement.style.setProperty("--window-sx", String(sx));
  document.documentElement.style.setProperty("--window-sy", String(sy));
}

// How far past the screen's middle the handle is carried before an open
// window turns, as a share of the screen.
const TURN_PAST = 0.1;

/**
 * While a window is open, the handle carried across the screen's middle turns
 * it to face the middle from the other side. Read from where the hand is,
 * not where the handle stopped: a handle held short of the middle by its
 * window must still be able to turn it.
 */
export function turnToward(x: number, y: number): void {
  const container = document.querySelector<HTMLElement>("#mode-container");
  if (!opened || !container) return;
  const w = screenWidth();
  const h = screenHeight();
  let { sx, sy } = openedToward;
  if (sx > 0 && x > w * (0.5 + TURN_PAST)) sx = -1;
  else if (sx < 0 && x < w * (0.5 - TURN_PAST)) sx = 1;
  if (sy < 0 && y < h * (0.5 - TURN_PAST)) sy = 1;
  else if (sy > 0 && y > h * (0.5 + TURN_PAST)) sy = -1;
  if (sx === openedToward.sx && sy === openedToward.sy) return;
  openedToward = { sx, sy };
  orient(container, openedToward);
}

/**
 * The lens turns toward the screen's center as the handle moves, and so does
 * the way a window will open, until one does: a window shows already facing
 * where it opens, never for a moment past the edge.
 */
export function syncLensDirection(x: number, y: number): void {
  const toward = towardCenter(x, y);
  const root = document.documentElement;
  root.style.setProperty("--lens-sx", String(toward.sx));
  root.style.setProperty("--lens-sy", String(toward.sy));
  const container = document.querySelector<HTMLElement>("#mode-container");
  if (container && !opened) orient(container, toward);
}

function ensureWindowBar(panel: HTMLElement): void {
  if (panel.querySelector(":scope > .tool-window-bar")) return;
  const mode = panel.dataset.modeAction || panel.id.replace(/-mode-container$|-container$/, "") || "tool";
  const sigil = MODE_SIGILS[mode] ?? "@";
  const bar = document.createElement("div");
  bar.className = "tool-window-bar";
  const title = document.createElement("button");
  title.type = "button";
  title.className = "tool-window-title";
  title.innerHTML = `<span class="tool-window-sigil" aria-hidden="true">${sigil}</span><span>${mode}</span>`;
  title.title = "Minimize or restore this panel";

  const minBtn = document.createElement("button");
  minBtn.type = "button";
  minBtn.className = "tool-window-min";
  minBtn.textContent = "−";
  minBtn.setAttribute("aria-label", `Minimize ${mode} panel`);
  minBtn.setAttribute("aria-expanded", "true");
  minBtn.title = "Minimize panel to pill";

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "tool-window-close";
  closeBtn.textContent = "×";
  closeBtn.setAttribute("aria-label", `Close ${mode} panel`);
  closeBtn.title = "Close panel";

  const toggleMinimize = () => {
    const next = !panel.hasAttribute("data-minimized");
    panel.toggleAttribute("data-minimized", next);
    minBtn.textContent = next ? "+" : "−";
    minBtn.setAttribute("aria-expanded", String(!next));
    minBtn.setAttribute("aria-label", next ? `Restore ${mode} panel` : `Minimize ${mode} panel`);
    minBtn.title = next ? "Restore panel" : "Minimize panel to pill";
    sync();
  };

  title.addEventListener("click", toggleMinimize);
  minBtn.addEventListener("click", toggleMinimize);
  closeBtn.addEventListener("click", () => {
    panel.removeAttribute("data-minimized");
    setDocumentMode(null, false);
  });

  bar.append(title, minBtn, closeBtn);
  panel.prepend(bar);
}

function sync(): void {
  const panel = openToolWindow();
  const root = document.documentElement;
  const container = document.querySelector<HTMLElement>("#mode-container");
  if (panel !== opened && panel && container) {
    ensureWindowBar(panel);
    panel.removeAttribute("data-minimized");
    const minBtn = panel.querySelector<HTMLButtonElement>(":scope > .tool-window-bar .tool-window-min");
    if (minBtn) {
      minBtn.textContent = "−";
      minBtn.setAttribute("aria-expanded", "true");
    }
    // Opening: the direction and the room it has now are what it keeps.
    const x = focal("x");
    const y = focal("y");
    openedToward = towardCenter(x, y);
    const { sx, sy } = openedToward;
    orient(container, openedToward);
    const r = rem();
    const side = MARGIN * r;
    const far = MARGIN * r;
    const roomX = sx > 0 ? screenWidth() - side - x : x - side;
    const roomY = sy < 0 ? y - far : screenHeight() - far - y;
    container.style.setProperty("--window-max-w", `${Math.max(FLOOR_W * r, roomX)}px`);
    container.style.setProperty("--window-max-h", `${Math.max(FLOOR_H * r, roomY)}px`);
    // Below the floor the handle makes room instead (focal-point.ts).
    requestAnimationFrame(() => window.dispatchEvent(new CustomEvent("tool-window-open")));
  }
  opened = panel;
  document.body.toggleAttribute("data-tool-window", Boolean(panel));
  document.body.toggleAttribute("data-tool-minimized", Boolean(panel?.hasAttribute("data-minimized")));
  if (panel) {
    const { width, height } = panel.getBoundingClientRect();
    root.style.setProperty("--window-w", `${width}px`);
    root.style.setProperty("--window-h", `${height}px`);
  }
}

export function initToolWindows(): void {
  const container = document.querySelector<HTMLElement>("#mode-container");
  if (!container || container.dataset.toolWindows) return;
  container.dataset.toolWindows = "";
  const resized = new ResizeObserver(sync);
  container.querySelectorAll("section").forEach(panel => resized.observe(panel));
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ["data-mode", "data-interface-depth"] });
  syncLensDirection(focal("x"), focal("y"));
  sync();
}
