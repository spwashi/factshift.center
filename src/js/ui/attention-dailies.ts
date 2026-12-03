// A shot sent from attention.productions plays as its dailies. Its link
// (#spw64=) carries the shot's Spw and its Midjourney prompt; when those lines
// arrive by a link, a clapper drops in over the canvas and claps, the frame
// letterboxes (or pillarboxes) to the shot's own ratio (the prompt's --ar),
// washed in its light's key colour from where the shot says the light comes
// from, and a focus ring lands on its third. A moment later the bars ease back
// so the canvas is usable, and the clapper settles into a slate in the corner.
// It stays while the canvas holds one of the shot's lines and lifts when
// another line is held. Typed as the title, attention.productions rolls in its
// viewfinder; entered, it comes through the lens (attention-stage.ts); sent,
// it is the dailies. The overlay takes no pointer.

export interface SentShot {
  shot: string;
  subject: string;
  light: string;
  lens: string;
  focus: string;
  from: string;
  ar: [number, number];
  lines: string[];
}

/** attention.productions' lights by their key colour (its src/vocabulary.js SHAPES.light; a test there holds this to it). */
export const LIGHT_KEYS: Readonly<Record<string, string>> = Object.freeze({
  "golden hour": "#f4b45c",
  "raking dawn": "#ffc4a0",
  noon: "#fffbef",
  overcast: "#c9d0d8",
  lamplight: "#ffb36b",
  "window light": "#f2efe6",
  "sodium night": "#ff9930",
  neon: "#ff5ad9",
  candlelight: "#ffce78",
});

/** Where the focus words put the ring, as shares of the frame across and down. */
export const FOCUS_AT: Readonly<Record<string, [number, number]>> = Object.freeze({
  center: [0.5, 0.5],
  "left third": [1 / 3, 0.5],
  "right third": [2 / 3, 0.5],
  "upper third": [0.5, 1 / 3],
  "lower third": [0.5, 2 / 3],
});

/** Where the light words put the wash's source, as shares of the frame ("behind" is behind the subject, at the focus). */
const FROM_AT: Readonly<Record<string, [number, number] | null>> = Object.freeze({ above: [0.5, -0.1], below: [0.5, 1.1], left: [-0.1, 0.5], right: [1.1, 0.5], behind: null });

const spaced = (word: string): string => word.replace(/_/g, " ").trim();
/** A line as the canvas may write it back: spacing is not part of what it says. */
const same = (line: string): string => line.replace(/\s+/g, "");

/** The shot in lines sent from attention.productions (its compose.js spwOf and the prompt line), or null for any other script. */
export function readSentShot(text: string): SentShot | null {
  const source = String(text ?? "");
  const head = /^!shot\[([^\]]+)\]\{([^}]*)\}\(([^)]+)\)<([^>]+)>/m.exec(source);
  const ar = /--ar (\d+):(\d+)/.exec(source);
  if (!head || !ar) return null;
  const focus = spaced(/=focus\[([^\]]+)\]/.exec(source)?.[1] ?? "center");
  const from = spaced(/=light_from\[([^\]]+)\]/.exec(source)?.[1] ?? "left");
  return {
    shot: spaced(head[1]),
    subject: head[2].trim(),
    light: spaced(head[3]),
    lens: spaced(head[4]),
    focus: focus in FOCUS_AT ? focus : "center",
    from: from in FROM_AT ? from : "left",
    ar: [Number(ar[1]), Number(ar[2])],
    lines: source.split("\n").map(same).filter(Boolean),
  };
}

/** The bars that frame a stage to a ratio: top and bottom (letterbox) or left and right (pillarbox), in px, none past `cap` of the stage. */
export function barsFor(width: number, height: number, [w, h]: [number, number], cap = 1): { x: number; y: number } {
  const ratio = w / h;
  if (!width || !height || !ratio) return { x: 0, y: 0 };
  if (width / height > ratio) return { x: Math.min((width - height * ratio) / 2, width * cap), y: 0 };
  return { x: 0, y: Math.min((height - width / ratio) / 2, height * cap) };
}

/** The slate's words: the shot, its lens, its light and its ratio. */
export const slateOf = (shot: SentShot): string => `${shot.shot} · ${shot.lens} · ${shot.light} · ${shot.ar.join(":")}`;

const SETTLED_CAP = 0.08;
let dailies: HTMLDivElement | null = null;
let held: SentShot | null = null;
let settled = false;
let timers: number[] = [];

function stageBox(): DOMRect | null {
  return document.getElementById("simulation")?.getBoundingClientRect() ?? null;
}

function el(tag: string, className: string, text = ""): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

/** Hold the overlay over the canvas, the bars at the shot's ratio (or eased back, once settled). */
function place(): void {
  const box = stageBox();
  if (!dailies || !held || !box) return;
  dailies.style.left = `${box.left}px`;
  dailies.style.top = `${box.top}px`;
  dailies.style.width = `${box.width}px`;
  dailies.style.height = `${box.height}px`;
  const bars = barsFor(box.width, box.height, held.ar, settled ? SETTLED_CAP : 1);
  dailies.style.setProperty("--bar-x", `${Math.round(bars.x)}px`);
  dailies.style.setProperty("--bar-y", `${Math.round(bars.y)}px`);
  const full = barsFor(box.width, box.height, held.ar);
  const [fx, fy] = FOCUS_AT[held.focus];
  const x = full.x + fx * (box.width - 2 * full.x);
  const y = full.y + fy * (box.height - 2 * full.y);
  dailies.style.setProperty("--focus-x", `${Math.round(x)}px`);
  dailies.style.setProperty("--focus-y", `${Math.round(y)}px`);
  const source = FROM_AT[held.from];
  dailies.style.setProperty("--light-x", source ? `${Math.round(source[0] * 100)}%` : `${Math.round(x)}px`);
  dailies.style.setProperty("--light-y", source ? `${Math.round(source[1] * 100)}%` : `${Math.round(y)}px`);
}

function build(shot: SentShot): HTMLDivElement {
  const root = el("div", "attention-dailies") as HTMLDivElement;
  root.setAttribute("aria-hidden", "true");
  root.style.setProperty("--light-key", LIGHT_KEYS[shot.light] ?? "#ffb36b");
  const clap = el("div", "dailies-clap");
  const sticks = el("div", "dailies-sticks");
  const board = el("div", "dailies-board");
  board.append(
    el("span", "dailies-row dailies-title", "attention.productions"),
    el("span", "dailies-row", `shot ${shot.shot}`),
    el("span", "dailies-row", `lens ${shot.lens}`),
    el("span", "dailies-row", `light ${shot.light}`),
    el("span", "dailies-row dailies-ar", `--ar ${shot.ar.join(":")}`),
    el("span", "dailies-row dailies-subject", shot.subject),
  );
  clap.append(sticks, board);
  root.append(
    el("div", "dailies-wash"),
    el("div", "dailies-flash"),
    el("div", "dailies-bar dailies-bar-top"),
    el("div", "dailies-bar dailies-bar-bottom"),
    el("div", "dailies-bar dailies-bar-left"),
    el("div", "dailies-bar dailies-bar-right"),
    el("div", "dailies-ring"),
    clap,
    el("p", "dailies-slate", slateOf(shot)),
  );
  return root;
}

function clear(): void {
  for (const timer of timers) window.clearTimeout(timer);
  timers = [];
}

/** Lift the dailies: the bars open, the slate fades. */
export function liftDailies(): void {
  const leaving = dailies;
  if (!leaving) return;
  clear();
  dailies = null;
  held = null;
  window.removeEventListener("resize", place);
  leaving.classList.add("lifting");
  window.setTimeout(() => leaving.remove(), 700);
}

/** Play a sent shot's dailies over the canvas. */
export function rollDailies(shot: SentShot): void {
  if (dailies) liftDailies();
  held = shot;
  settled = false;
  dailies = build(shot);
  document.body.append(dailies);
  place();
  window.addEventListener("resize", place);
  const canvas = document.getElementById("simulation");
  canvas?.classList.add("attention-soft");
  const at = (ms: number, step: () => void) => timers.push(window.setTimeout(step, ms));
  // The board drops, the sticks clap, the bars close to the shot's ratio as focus pulls; then it all eases back.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    place();
    dailies?.classList.add("dropping");
  }));
  at(520, () => dailies?.classList.add("clapped"));
  at(640, () => {
    dailies?.classList.add("framed");
    canvas?.classList.add("attention-pull");
    canvas?.classList.remove("attention-soft");
  });
  at(2200, () => canvas?.classList.remove("attention-pull"));
  at(2900, () => {
    settled = true;
    dailies?.classList.add("settled");
    place();
  });
}

/** Follow the title: the dailies stay while the canvas holds one of the shot's lines, and lift for any other. */
export function dailiesForTitle(text: string): void {
  if (held && !held.lines.includes(same(String(text ?? "")))) liftDailies();
}
