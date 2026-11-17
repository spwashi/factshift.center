// When the title is attention.productions, the canvas becomes its viewfinder:
// scope bars close in from top and bottom, the frame's corners draw
// themselves, the thirds come up, a lamplight wash drifts across, and the
// whole stage pulls focus from soft to sharp under a breathing lime ring on
// the left third, with a slate in the corner. It is the page's own mark, the
// one attention.productions draws, and it stays while that title holds; any
// other title lifts it. A shot sent from attention.productions (a #spw64= link
// carrying its Spw and its Midjourney prompt) is not this: it loads as lines,
// like any script, and plays as its dailies (attention-dailies.ts). The
// overlay takes no pointer, so the canvas works through it.
//
// Entering it is its own shot. When a node that reads attention.productions is
// entered (a spread, a wheel, a tap; frame-page.ts enterNode), the iris closes
// on that node, a lime ring riding its edge, and the page goes. The entered
// page opens out of the same spot, the iris widening to the frame as the bars
// land, and its slate says the step: #>enter · attention.productions · from
// the parent's first word. Typed as a title, it rolls in as above; entered,
// it comes through the lens.

/** The title's word, with any marks in front and any slots after it. */
const ATTENTION = /^[~?!*.^#@&=%$]*attention\.productions(?![\w.-])/i;

const SVG_NS = "http://www.w3.org/2000/svg";
/** Scope, as far as the line allows: no bar is taller than 8% of the stage, so the word near its top stays in view. */
const SCOPE = 2.39;
const MAX_BAR = 0.08;

/** Where a step in began, kept for the entered page: a share of the stage across and down, and when. */
const ENTER_MARK = "factshift.attention-enter";
const IRIS_CLOSE = 420;
const IRIS_OPEN = 900;

let stage: HTMLDivElement | null = null;
let lifting = 0;
let following = 0;

/** Whether a title names attention.productions. */
export const isAttentionTitle = (text: string): boolean => ATTENTION.test(String(text ?? "").trim());

/** Whether a page was entered from a parent page: its address carries the frame and the parent's own. */
export function isEnteredSearch(search: string): boolean {
  const params = new URLSearchParams(search);
  return params.has("frame") && params.has("in");
}

/** The entered page's slate: the step in, and the page it came from by its first word (by its line, cut short, when that word is attention.productions too). */
export function enteredSlate(search: string): string {
  const parent = (new URLSearchParams(new URLSearchParams(search).get("in") ?? "").get("spw") ?? "").trim();
  let from = parent.replace(/^[~?!*.^#@&=%$]+/, "").split(/[\s{[(<]/)[0].slice(0, 24);
  if (isAttentionTitle(from)) from = parent.length > 40 ? `${parent.slice(0, 39)}…` : parent;
  return `#>enter · attention.productions${from ? ` · from ${from}` : ""}`;
}

/** Where a fresh step in began (shares of the stage), or null when there is none, it is malformed, or it is older than a few seconds. */
export function readEnterMark(raw: string | null, now: number): { x: number; y: number } | null {
  try {
    const mark = JSON.parse(raw ?? "null");
    if (!mark || typeof mark.at !== "number" || now < mark.at || now - mark.at > 8000) return null;
    if (![mark.x, mark.y].every((v) => typeof v === "number" && v >= 0 && v <= 1)) return null;
    return { x: mark.x, y: mark.y };
  } catch {
    return null;
  }
}

const reduced = (): boolean => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** Run the iris from one radius to another around a point on the stage, then hand `done` the iris. */
function iris(box: DOMRect, x: number, y: number, from: number, to: number, ms: number, done: (el: HTMLDivElement) => void): void {
  const el = document.createElement("div");
  el.className = "attention-iris";
  el.setAttribute("aria-hidden", "true");
  el.style.left = `${box.left}px`;
  el.style.top = `${box.top}px`;
  el.style.width = `${box.width}px`;
  el.style.height = `${box.height}px`;
  el.style.setProperty("--iris-x", `${Math.round(x)}px`);
  el.style.setProperty("--iris-y", `${Math.round(y)}px`);
  const ring = document.createElement("div");
  ring.className = "attention-iris-ring";
  el.append(ring);
  document.body.append(el);
  const start = performance.now();
  const frame = (now: number) => {
    const t = Math.min(1, (now - start) / ms);
    const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
    const r = from + (to - from) * eased;
    el.style.setProperty("--iris-r", `${r.toFixed(1)}px`);
    if (t < 1) requestAnimationFrame(frame);
    else done(el);
  };
  requestAnimationFrame(frame);
}

/**
 * Enter a node that reads attention.productions: the iris closes on it, and
 * then `go` leaves for the entered page, which opens out of the same spot.
 * Without the node on screen, or with reduced motion, it goes at once.
 */
export function pushInto(nodeId: string, go: () => void): void {
  const box = stageBox();
  const group = [...document.querySelectorAll<SVGGElement>("#simulation g.node-group")].find((g) => g.getAttribute("data-node-id") === nodeId);
  const at = group?.getBoundingClientRect();
  if (!box || !at || !at.width) return go();
  const x = at.left + at.width / 2 - box.left;
  const y = at.top + at.height / 2 - box.top;
  try {
    sessionStorage.setItem(ENTER_MARK, JSON.stringify({ x: x / box.width, y: y / box.height, at: Date.now() }));
  } catch {
    // Without storage the entered page opens from its middle.
  }
  if (reduced()) return go();
  iris(box, x, y, Math.hypot(box.width, box.height), Math.max(at.width, at.height) * 0.6, IRIS_CLOSE, () => window.setTimeout(go, 90));
}

/** On an entered page, open the iris out of where the step in began, or the middle. */
function openFromEnter(): void {
  const box = stageBox();
  if (!box || reduced()) return;
  let raw: string | null = null;
  try {
    raw = sessionStorage.getItem(ENTER_MARK);
    sessionStorage.removeItem(ENTER_MARK);
  } catch {
    raw = null;
  }
  const mark = readEnterMark(raw, Date.now()) ?? { x: 0.5, y: 0.5 };
  const x = mark.x * box.width;
  const y = mark.y * box.height;
  const far = Math.max(Math.hypot(x, y), Math.hypot(box.width - x, y), Math.hypot(x, box.height - y), Math.hypot(box.width - x, box.height - y));
  iris(box, x, y, 18, far + 4, IRIS_OPEN, (el) => el.remove());
}

/** The canvas this sits over, and where. */
function stageBox(): DOMRect | null {
  return document.getElementById("simulation")?.getBoundingClientRect() ?? null;
}

/** Hold the overlay over the canvas, the bars at scope (or a fifth of the stage, whichever is less). */
function place(): void {
  const box = stageBox();
  if (!stage || !box) return;
  stage.style.left = `${box.left}px`;
  stage.style.top = `${box.top}px`;
  stage.style.width = `${box.width}px`;
  stage.style.height = `${box.height}px`;
  const bar = Math.max(0, Math.min(box.height * MAX_BAR, (box.height - box.width / SCOPE) / 2));
  stage.style.setProperty("--bar", `${Math.round(bar)}px`);
}

function svg(tag: string, attrs: Record<string, string>): SVGElement {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

/** Keep the ring on the title's own node, the subject, as the simulation settles it; the left third until there is one. */
function follow(): void {
  const ring = stage?.querySelector<HTMLElement>(".attention-ring");
  const box = stageBox();
  if (!ring || !box) return;
  // A node's label can be cut short on screen; its name is on the data the simulation bound to it.
  const nameOf = (g: SVGGElement) => String((g as unknown as { __data__?: { name?: string } }).__data__?.name ?? "");
  const node = [...document.querySelectorAll<SVGGElement>("#simulation g.node-group")].find((g) => isAttentionTitle(nameOf(g)));
  const at = node?.getBoundingClientRect();
  if (at && at.width) {
    ring.style.left = `${at.left + at.width / 2 - box.left}px`;
    ring.style.top = `${at.top + at.height / 2 - box.top}px`;
  } else {
    ring.style.left = "33.333%";
    ring.style.top = "50%";
  }
}

/** The viewfinder, drawn in the frame between the bars: corners, thirds, the ring, and a slate. */
function build(): HTMLDivElement {
  const el = document.createElement("div");
  el.className = "attention-stage";
  el.setAttribute("aria-hidden", "true");
  const top = document.createElement("div");
  top.className = "attention-bar attention-bar-top";
  const bottom = document.createElement("div");
  bottom.className = "attention-bar attention-bar-bottom";
  const wash = document.createElement("div");
  wash.className = "attention-wash";
  const frame = document.createElement("div");
  frame.className = "attention-frame";
  const drawing = svg("svg", { viewBox: "0 0 100 100", preserveAspectRatio: "none", class: "attention-lines" });
  const arm = 6;
  drawing.append(
    svg("path", { class: "attention-corners", d: `M2 ${2 + arm}V2H${2 + arm}M${98 - arm} 2H98V${2 + arm}M98 ${98 - arm}V98H${98 - arm}M${2 + arm} 98H2V${98 - arm}` }),
    ...[33.333, 66.667].flatMap((at) => [
      svg("line", { class: "attention-third", x1: String(at), y1: "2", x2: String(at), y2: "98" }),
      svg("line", { class: "attention-third", x1: "2", y1: String(at), x2: "98", y2: String(at) }),
    ]),
  );
  const ring = document.createElement("div");
  ring.className = "attention-ring";
  const slate = document.createElement("p");
  slate.className = "attention-slate";
  slate.textContent = "attention.productions · one concept in the frame";
  frame.append(drawing, slate);
  el.append(wash, frame, top, bottom, ring);
  return el;
}

function open(entered = false): void {
  window.clearTimeout(lifting);
  if (stage) {
    stage.classList.remove("lifting");
    return;
  }
  stage = build();
  if (entered) {
    stage.classList.add("entered");
    const slate = stage.querySelector(".attention-slate");
    if (slate) slate.textContent = enteredSlate(window.location.search);
    openFromEnter();
  }
  document.body.append(stage);
  place();
  window.addEventListener("resize", place);
  follow();
  window.clearInterval(following);
  following = window.setInterval(follow, 400);
  // The stage pulls focus with it: soft at first, sharp as the bars land.
  const canvas = document.getElementById("simulation");
  canvas?.classList.add("attention-soft");
  requestAnimationFrame(() => requestAnimationFrame(() => {
    stage?.classList.add("rolling");
    canvas?.classList.add("attention-pull");
    canvas?.classList.remove("attention-soft");
    window.setTimeout(() => canvas?.classList.remove("attention-pull"), 1600);
  }));
}

function close(): void {
  const leaving = stage;
  if (!leaving) return;
  leaving.classList.add("lifting");
  window.removeEventListener("resize", place);
  window.clearInterval(following);
  lifting = window.setTimeout(() => {
    leaving.remove();
    if (stage === leaving) stage = null;
  }, 700);
}

/** Follow the title: attention.productions rolls the viewfinder in (through the lens, on a page it was entered as); anything else lifts it. */
export function stageForTitle(text: string): void {
  if (isAttentionTitle(text)) open(isEnteredSearch(window.location.search));
  else close();
}
