import { referenceTiming, setReferenceTiming, type ReferenceTiming } from "./reference-timing";
// Which surface took a touch, said as the touch begins. A container and the
// frame answer the same hand at two scales: a container acts within this line
// (its size, its reading, the camera on it); the frame moves between lines. Near a phone's edge the two overlap (the frame's 72px band lies over
// the outermost body), so the reader is told which one has the touch before
// the gesture lands. The grammar stays where it was; this only says who heard.
//
// gestureMap is the same grammar side by side, opened from the menu's gestures row.
import { expire } from "./ephemeral";
import { taught } from "./handle-said";

export type Surface = "body" | "frame";

const SAYS: Record<Surface, string> = {
  body: "this body · within this line",
  frame: "the frame · between lines",
};

let tag: HTMLOutputElement | null = null;
let hide: ReturnType<typeof setTimeout> | undefined;

// The words teach and then step aside; the light on the surface stays. The
// count is this browser's, shared with the landmarks (handle-said.ts), so a
// new visit does not teach the same surface again.

/** Light the surface, and for its first few touches say its name beside them. `name` is the body's own word. */
export function handOn(surface: Surface, at: { x: number; y: number }, name = "", element: Element | null = null): void {
  document.body.dataset.handOn = surface;
  document.querySelector("g.region-group[data-hand]")?.removeAttribute("data-hand");
  element?.setAttribute("data-hand", "");
  if (tag) delete tag.dataset.shown;
  clearTimeout(hide);
  hide = expire(handOff);
  if (taught(`hand-${surface}`)) return;
  if (!tag?.isConnected) {
    tag = document.body.appendChild(document.createElement("output"));
    tag.id = "hand-on";
  }
  tag.textContent = name ? SAYS[surface].replace("this body", name) : SAYS[surface];
  tag.dataset.surface = surface;
  tag.dataset.shown = "";
  tag.style.left = `${Math.max(8, Math.min(window.innerWidth - 220, at.x - 60))}px`;
  tag.style.top = `${Math.max(8, at.y - 56)}px`;
}

export function handOff(): void {
  delete document.body.dataset.handOn;
  document.querySelector("g.region-group[data-hand]")?.removeAttribute("data-hand");
  if (tag) delete tag.dataset.shown;
}

const ROWS: Array<[string, string, string]> = [
  ["drag", "moves it; from a side edge, moves that side", "· "],
  ["pinch", "resizes it; quick, folds or opens it", "· "],
  ["flick ← →", "steps its parts; in from an edge, the next body", "back and forward through lines"],
  ["flick ↑ ↓", "by its parts, as particles; back as written", "in a body; out, and at the top refresh"],
  ["flick ↗ ↙", "in one level, out one level", "· "],
  ["tap", "frames it", "· "],
];

let card: HTMLElement | null = null;

/** The two surfaces side by side. A tap anywhere puts it away. */
export function showGestureMap(): void {
  if (!card?.isConnected) {
    card = document.body.appendChild(document.createElement("aside"));
    card.id = "gesture-map";
    card.setAttribute("aria-label", "What a hand does on a container and on the frame");
    card.innerHTML = `<table><thead><tr><th></th><th scope="col">on a container<small>within this line</small></th><th scope="col">on the frame<small>between lines</small></th></tr></thead><tbody>${ROWS.map(([hand, body, frame]) => `<tr><th scope="row">${hand}</th><td>${body}</td><td>${frame}</td></tr>`).join("")}</tbody></table><p class="gesture-map-keys"><kbd>↑</kbd> <kbd>↓</kbd> lines · <kbd>←</kbd> <kbd>→</kbd> back and forward · <kbd>Shift</kbd> + arrows: in, out and across what a line holds</p>`;
    const label = card.appendChild(document.createElement("label"));
    label.textContent = "Canvas and frame hold ";
    const select = label.appendChild(document.createElement("select"));
    for (const [value, name] of [["quick", "Quick (450 ms)"], ["deliberate", "Deliberate (750 ms)"], ["slow", "Slow (1.1 s)"]]) {
      select.add(new Option(name, value));
    }
    select.value = referenceTiming();
    select.onchange = () => setReferenceTiming(select.value as ReferenceTiming);
    const done = card.appendChild(document.createElement("button"));
    done.type = "button";
    done.textContent = "Done";
    card.addEventListener("click", event => {
      if (!label.contains(event.target as Node)) card!.hidden = true;
    });
  }
  card.hidden = false;
}
