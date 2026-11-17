// When the title is attention.productions, the canvas becomes its viewfinder:
// scope bars close in from top and bottom, the frame's corners draw
// themselves, the thirds come up, a lamplight wash drifts across, and the
// whole stage pulls focus from soft to sharp under a breathing lime ring on
// the left third, with a slate in the corner. It is the page's own mark, the
// one attention.productions draws, and it stays while that title holds; any
// other title lifts it. A shot sent from attention.productions (a #spw64= link
// carrying its Spw and its Midjourney prompt) is not this: it loads as lines,
// like any script. The overlay takes no pointer, so the canvas works through it.

/** The title's word, with any marks in front and any slots after it. */
const ATTENTION = /^[~?!*.^#@&=%$]*attention\.productions(?![\w.-])/i;

const SVG_NS = "http://www.w3.org/2000/svg";
/** Scope, as far as the line allows: no bar is taller than 8% of the stage, so the word near its top stays in view. */
const SCOPE = 2.39;
const MAX_BAR = 0.08;

let stage: HTMLDivElement | null = null;
let lifting = 0;
let following = 0;

/** Whether a title names attention.productions. */
export const isAttentionTitle = (text: string): boolean => ATTENTION.test(String(text ?? "").trim());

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

function open(): void {
  window.clearTimeout(lifting);
  if (stage) {
    stage.classList.remove("lifting");
    return;
  }
  stage = build();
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

/** Follow the title: attention.productions rolls the viewfinder in; anything else lifts it. */
export function stageForTitle(text: string): void {
  if (isAttentionTitle(text)) open();
  else close();
}
