// Moving between concepts is the browser's history. A held line whose head
// word changes is a step to another concept and takes a new entry; an edit
// inside the same concept (a part added, a mark changed, a slot filled)
// rewrites the entry it is on. Back and forward restore the line each entry
// held, so the browser's own buttons, Alt+← →, a trackpad's swipe, and a
// swipe in from either edge of the canvas all walk one path:
//
//   from the left edge, rightward    back: the concept before this one
//   from the right edge, leftward    forward: the one you came back from
//
// The edges are the frame (its ← →, frame-refresh.ts) and a band inside each
// side of the canvas's empty ground (here, beside frame-refresh's pull, which
// takes only a pull down). While a swipe would land, a tab at that edge
// follows the finger and names where it goes; let go short of it and
// nothing happens. The lines this browser keeps across visits stay on the
// hash's ← → (hash-gestures.ts); this is the path through this visit.
import { readLineSlots } from "../modes/spw/line-slots";

const MARKS = /^[~?!*.^#@&=%$]+/;
const SIDE_BAND = 28;
const CLAIM = 12;
const LAND = 56;

type Entry = { factshiftAt: number; factshiftBack?: string; factshiftAhead?: string };

let at = 0;
let current: () => string = () => "";

function entry(): Partial<Entry> {
  const state = history.state;
  return state && typeof state === "object" ? (state as Partial<Entry>) : {};
}

function headOf(line: string): string {
  const word = readLineSlots(line).word || line.trim();
  return (word.startsWith("#>") ? word : word.replace(MARKS, "")).trim();
}

/** Whether a held line going from `before` to `line` steps to another concept. */
export function isConceptMove(before: string, line: string): boolean {
  return Boolean(before && line && before !== line && headOf(before) !== headOf(line));
}

/** Write the held line's address: a new entry for a new concept, the same entry for an edit. */
export function writeConceptAddress(url: URL, before: string, line: string): void {
  if (isConceptMove(before, line)) {
    at += 1;
    history.pushState({ factshiftAt: at, factshiftBack: before } satisfies Entry, "", url);
  } else {
    history.replaceState(history.state, "", url);
  }
}

type NavigationLike = {
  canGoBack: boolean;
  canGoForward: boolean;
  currentEntry: { index: number } | null;
  entries: () => Array<{ url: string | null }>;
};
const navigation = (): NavigationLike | null => (window as unknown as { navigation?: NavigationLike }).navigation ?? null;

/**
 * The line one step away (-1 back, +1 forward): a string when it is known,
 * "" for a page with no line, null when the step goes nowhere known.
 */
export function conceptNeighbor(by: number): string | null {
  const nav = navigation();
  if (nav?.currentEntry) {
    const step = nav.entries()[nav.currentEntry.index + by];
    if (step?.url) {
      const url = new URL(step.url);
      if (url.origin === location.origin && url.pathname === location.pathname) return url.searchParams.get("spw") ?? "";
    }
  }
  const remembered = by < 0 ? entry().factshiftBack : entry().factshiftAhead;
  return typeof remembered === "string" ? remembered : null;
}

/** Whether there is anywhere to step (-1 back, +1 forward). */
export function canStepConcept(by: number): boolean {
  const nav = navigation();
  if (nav) return by < 0 ? nav.canGoBack : nav.canGoForward;
  return conceptNeighbor(by) !== null || (by < 0 && history.length > 1);
}

const short = (line: string) => (line.length > 30 ? `${line.slice(0, 29)}…` : line);

/** Where a step lands, as the swipe's name: "back · garden[care]", or "" for nowhere. */
export function conceptStepName(by: number): string {
  if (!canStepConcept(by)) return "";
  const line = conceptNeighbor(by);
  const way = by < 0 ? "back" : "forward";
  return line ? `${way} · ${short(line)}` : way;
}

export function stepConcept(by: number): void {
  if (!canStepConcept(by)) return;
  if (by < 0) history.back();
  else history.forward();
}

// The tab at the edge a swipe comes from: it follows the finger and names the step.
let cue: HTMLOutputElement | null = null;
let downX = 0;

/** Show the cue for a step from this side, pulled `distance` px; null puts it away. */
export function showStepCue(by: number, distance: number | null): void {
  if (!cue?.isConnected) {
    cue = document.body.appendChild(document.createElement("output"));
    cue.id = "concept-step";
    cue.setAttribute("aria-live", "polite");
  }
  if (distance === null) {
    delete cue.dataset.shown;
    delete cue.dataset.armed;
    return;
  }
  const name = conceptStepName(by);
  cue.dataset.side = by < 0 ? "left" : "right";
  cue.dataset.shown = "";
  cue.toggleAttribute("data-armed", Boolean(name) && distance >= LAND);
  cue.toggleAttribute("data-nowhere", !name);
  // It arrives whole as letting go would land, so its name is read before the step.
  cue.style.setProperty("--progress", String(Math.min(Math.max(distance, 0) / LAND, 1)));
  const [way, ...line] = (name || (by < 0 ? "nothing before this" : "nothing ahead")).split(" · ");
  cue.replaceChildren();
  const head = cue.appendChild(document.createElement("span"));
  head.className = "concept-step-way";
  head.textContent = `${by < 0 ? "‹" : "›"} ${way}`;
  if (line.length) {
    const said = cue.appendChild(document.createElement("code"));
    said.textContent = line.join(" · ");
  }
}

/** The frame's swipe follows the finger with the cue (frame-refresh.ts's ← →). */
export const trackStep = (by: number) => (event: PointerEvent | null) =>
  showStepCue(by, event ? Math.abs(event.clientX - downX) : null);

/** A band inside each side of the canvas's empty ground: a swipe inward steps. */
function initSideSteps(): void {
  let start: { id: number; x: number; y: number; by: number } | null = null;
  let stepping = false;
  let swallowUntil = 0;
  const stop = () => {
    if (stepping) showStepCue(start?.by ?? -1, null);
    start = null;
    stepping = false;
  };
  document.addEventListener("pointerdown", (event) => {
    downX = event.clientX;
    if (start && event.pointerId !== start.id) {
      // A second finger is a pinch.
      stop();
      return;
    }
    if (event.pointerType === "mouse") return;
    const target = event.target as Element | null;
    if (!target?.closest("svg") || target.closest("g.node-group, g.region-group, button, input, textarea")) return;
    const stage = document.body.getBoundingClientRect();
    const by = event.clientX <= stage.left + SIDE_BAND ? -1 : event.clientX >= stage.right - SIDE_BAND ? 1 : 0;
    if (!by) return;
    start = { id: event.pointerId, x: event.clientX, y: event.clientY, by };
    stepping = false;
  }, true);
  window.addEventListener("pointermove", (event) => {
    if (!start || event.pointerId !== start.id) return;
    // Inward: rightward from the left band, leftward from the right.
    const inward = (event.clientX - start.x) * -start.by;
    const dy = event.clientY - start.y;
    if (!stepping) {
      if (inward > CLAIM && inward > Math.abs(dy) * 2) stepping = true;
      else if (Math.abs(dy) > CLAIM || inward < -CLAIM) {
        start = null;
        return;
      } else return;
    }
    showStepCue(start.by, inward);
  }, true);
  window.addEventListener("pointerup", (event) => {
    if (!start || event.pointerId !== start.id) return;
    const by = start.by;
    const far = stepping && (event.clientX - start.x) * -by >= LAND;
    if (stepping) swallowUntil = performance.now() + 350;
    stop();
    if (far) stepConcept(by);
  }, true);
  window.addEventListener("pointercancel", (event) => {
    if (start && event.pointerId === start.id) stop();
  }, true);
  window.addEventListener("click", (event) => {
    if (performance.now() > swallowUntil) return;
    swallowUntil = 0;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
}

/**
 * Keep the path: this entry's place on it, and on back or forward the line
 * that entry held, restored through `restore` (setHeldLine without writing
 * the address, held-line.ts). `line` reads the line held now.
 */
export function initConceptHistory(line: () => string, restore: (line: string) => void): void {
  current = line;
  const here = entry();
  if (typeof here.factshiftAt === "number") at = here.factshiftAt;
  else history.replaceState({ ...here, factshiftAt: 0 } satisfies Entry, "");
  window.addEventListener("popstate", (event) => {
    const next = (event.state as Partial<Entry> | null)?.factshiftAt ?? 0;
    const left = current();
    // Coming back, this entry learns what lies ahead of it (for browsers without the Navigation API).
    if (next < at && left) history.replaceState({ ...entry(), factshiftAt: next, factshiftAhead: left } satisfies Entry, "");
    at = next;
    const arrived = new URL(location.href).searchParams.get("spw") ?? "";
    if (arrived !== left) restore(arrived);
    showStepCue(-1, null);
  });
  initSideSteps();
}
