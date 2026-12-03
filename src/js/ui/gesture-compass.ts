// The card a surface shows when it is held: its name, what a tap does, and
// where each swipe lands. It is for the eye; the [...] menu's gestures row
// says the same for every reader. flashCompass names a held node.
import { ephemeralMs } from "./ephemeral";
import { directionSigil } from "./interaction-tree";
import type { Direction, GestureMap } from "./gestures";

const GLYPH: Record<Direction, string> = { left: "←", right: "→", up: "↑", down: "↓" };
const GAP = 10;
const EDGE = 4;

let card: HTMLElement | null = null;
let landing: HTMLElement | null = null;
let hideTimer: ReturnType<typeof setTimeout> | undefined;

function ensure(): { card: HTMLElement; landing: HTMLElement } {
  if (!card) {
    card = document.body.appendChild(document.createElement("div"));
    card.id = "gesture-card";
    card.setAttribute("aria-hidden", "true");
    card.hidden = true;
  }
  if (!landing) {
    landing = document.body.appendChild(document.createElement("div"));
    landing.id = "gesture-landing";
    landing.setAttribute("aria-hidden", "true");
    landing.hidden = true;
  }
  return { card, landing };
}

function clampInto(element: HTMLElement, left: number, top: number): void {
  const { width, height } = element.getBoundingClientRect();
  element.style.left = `${Math.min(Math.max(EDGE, left), window.innerWidth - width - EDGE)}px`;
  element.style.top = `${Math.min(Math.max(EDGE, top), window.innerHeight - height - EDGE)}px`;
}

function row(glyph: string, name: string): string {
  const quiet = name ? "" : " data-quiet";
  return `<dt>${glyph}</dt><dd${quiet}>${name || "·"}</dd>`;
}

function escape(text: string): string {
  return text.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] ?? c));
}

/** The legend, above the surface when there is room, else below it. */
function showCard(element: Element, map: GestureMap): void {
  const { card } = ensure();
  const rows = [
    row(`. tap`, escape(map.tap?.() ?? "")),
    ...(["left", "right", "up", "down"] as Direction[]).map(direction =>
      row(`${directionSigil(direction)} ${GLYPH[direction]}`, escape(map.swipe?.[direction]?.name() ?? ""))),
  ];
  if (map.place) rows.push(row("? drag", "move"));
  const heading = map.surfaceLabel?.() || map.surface;
  card.innerHTML = `<p>@${escape(heading)}</p><dl>${rows.join("")}</dl>`;
  card.hidden = false;
  const rect = element.getBoundingClientRect();
  const { height, width } = card.getBoundingClientRect();
  const above = rect.top - GAP - height;
  clampInto(card, rect.left + rect.width / 2 - width / 2, above >= EDGE ? above : rect.bottom + GAP);
}

export function showCompass(element: Element, map: GestureMap, autoHideMs = 0): void {
  clearTimeout(hideTimer);
  const { landing } = ensure();
  landing.hidden = true;
  showCard(element, map);
  if (autoHideMs) hideCompass(Math.max(autoHideMs, ephemeralMs()));
}

export function hideCompass(delay = 0): void {
  clearTimeout(hideTimer);
  const clear = () => {
    if (card) card.hidden = true;
    if (landing) {
      landing.hidden = true;
      delete landing.dataset.preview;
    }
  };
  if (delay <= 0) clear();
  else hideTimer = setTimeout(clear, delay);
}

/** Live swipe-lock preview above the surface while the finger is still down. */
export function previewCompass(element: Element, direction: Direction, name: string): void {
  if (!name) return;
  clearTimeout(hideTimer);
  const { card, landing } = ensure();
  card.hidden = true;
  landing.textContent = `${directionSigil(direction)} ${GLYPH[direction]} ${name}`;
  landing.dataset.preview = direction;
  landing.hidden = false;
  const rect = element.getBoundingClientRect();
  const { width, height } = landing.getBoundingClientRect();
  const above = rect.top - GAP - height;
  clampInto(landing, rect.left + rect.width / 2 - width / 2, above >= EDGE ? above : rect.bottom + GAP);
}

/** A gesture that landed answers with its name, briefly, above the surface. */
export function flashCompass(element: Element, name: string): void {
  clearTimeout(hideTimer);
  const { card, landing } = ensure();
  card.hidden = true;
  delete landing.dataset.preview;
  landing.textContent = name;
  landing.hidden = false;
  const rect = element.getBoundingClientRect();
  const { width, height } = landing.getBoundingClientRect();
  clampInto(landing, rect.left + rect.width / 2 - width / 2, rect.top - GAP - height);
  hideCompass(Math.min(1200, ephemeralMs()));
}
