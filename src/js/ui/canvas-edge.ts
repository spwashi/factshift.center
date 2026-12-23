// The canvas's edge, as a reader has chosen it (reading.ts, frame).
//
//   open  none. The canvas runs to the window.
//   box   a wall on the table. It is part of the canvas, so it moves with the
//         camera, and everything on the canvas stays inside it (forces.ts).
//   mat   a border on the window. It holds still while the camera moves and
//         what is on the canvas goes under it. A word the last line said and
//         this one does not lies behind it, on the side where it stood, until
//         a tap puts it back in what held it (ts/spw/scope.ts).
//
// The mat is drawn by its stylesheet (interaction/canvas-edge.scss), and each
// table brings its own.
import { screenSize } from "../../ts/simulation/forces";
import { onStageChanged } from "../../ts/simulation/stage-mark";
import { setWalled, stageOf, wallOf } from "../../ts/simulation/stage";
import { behind, putBack, type Said } from "../../ts/spw/scope";
import { splitMarks } from "../vendor/spw-reader/reader.min.js";
import { getHeldLine, onHeldLine, setHeldLine } from "../modes/spw/held-line";
import { frameShown } from "../modes/spw/reading";
import { ensureSpwashiInterface } from "../spwashi/interface";
import { sayNearHandle } from "./handle-said";

type Side = "left" | "right";

const SVG = "http://www.w3.org/2000/svg";
/** Farther than any camera sees: the wall's shade reaches this far. */
const FAR = 20000;

// ── the wall ───────────────────────────────────────────────────────────────

function drawWall(): void {
  const { width, height } = screenSize();
  const wall = wallOf(width, height);
  let group = document.querySelector<SVGGElement>("#canvas-wall");
  if (!wall) {
    group?.remove();
    return;
  }
  if (!group) {
    group = document.createElementNS(SVG, "g");
    group.id = "canvas-wall";
    group.append(document.createElementNS(SVG, "path"), document.createElementNS(SVG, "rect"));
    document.querySelector("#simulation .simulation-content")?.prepend(group);
  }
  const { x, y } = wall;
  const box = `M${x} ${y}h${wall.width}v${wall.height}h${-wall.width}z`;
  group.querySelector("path")!.setAttribute("d", `M${-FAR} ${-FAR}h${FAR * 2}v${FAR * 2}h${-FAR * 2}z${box}`);
  const rim = group.querySelector("rect")!;
  for (const [name, value] of Object.entries(wall)) rim.setAttribute(name, String(value));
}

// ── what lies behind the mat ───────────────────────────────────────────────

let last = "";
let lying: Said[] = [];
const sides = new Map<string, Side>();

/** Which half of the stage each word of the line stands in now, for when it leaves. */
function noteSides(): void {
  const { width, height } = screenSize();
  const stage = stageOf(width, height);
  for (const node of ensureSpwashiInterface().nodes ?? []) {
    const name = splitMarks(String(node.name ?? "")).name.trim();
    if (name) sides.set(name, (node.anchor?.x ?? node.x ?? 0) < stage.x + stage.width / 2 ? "left" : "right");
  }
}

const isPocket = (): boolean => window.matchMedia("(max-width: 40rem)").matches;

function slipOf(word: Said): HTMLLIElement {
  const item = document.createElement("li");
  const button = item.appendChild(document.createElement("button"));
  button.type = "button";
  button.textContent = word.held.length ? `${word.word}{${word.held.length}}` : word.text;
  button.title = `${word.text} left the line. Put it back${word.holder ? ` in ${word.holder}` : ""}.`;
  button.tabIndex = -1;
  button.onclick = () => {
    // In a pocket only its end shows, so the first tap draws it out to be read.
    if (isPocket() && !button.hasAttribute("data-out")) {
      document.querySelectorAll(".left-scope [data-out]").forEach(other => other.removeAttribute("data-out"));
      button.dataset.out = "";
      return;
    }
    const hadFocus = document.activeElement === button;
    setHeldLine(putBack(getHeldLine(), word));
    sayNearHandle(`${word.name} is back${word.holder ? ` in ${word.holder}` : ""}`);
    // Its slip has gone back to the line, so the next one takes the keyboard, or the title when none is left.
    if (hadFocus) document.querySelector<HTMLElement>(".left-scope button, h1")?.focus({ preventScroll: true });
  };
  return item;
}

function listOf(side: Side): HTMLUListElement {
  const id = `left-scope-${side}`;
  let list = document.querySelector<HTMLUListElement>(`#${id}`);
  if (!list) {
    list = document.createElement("ul");
    list.id = id;
    list.className = "left-scope";
    list.dataset.side = side;
    list.setAttribute("role", "toolbar");
    list.setAttribute("aria-orientation", "vertical");
    list.setAttribute("aria-label", `Words that left the line, ${side}`);
    // One stop for the Tab key; the arrows go along it.
    list.addEventListener("keydown", event => {
      const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
      if (!step) return;
      event.preventDefault();
      event.stopPropagation();
      const buttons = [...list!.querySelectorAll("button")];
      const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
      buttons[(at + step + buttons.length) % buttons.length]?.focus();
    });
  }
  return list;
}

function drawMat(): void {
  const header = document.querySelector("body > header");
  const shown = frameShown() === "mat";
  let mat = document.querySelector<HTMLElement>("#canvas-mat");
  if (!shown || !header) {
    document.querySelectorAll("#canvas-mat, .left-scope").forEach(element => element.remove());
    return;
  }
  // Ahead of the page's own tools, so they stand on it, and after the canvas, which goes under it.
  if (!mat) {
    mat = document.createElement("div");
    mat.id = "canvas-mat";
    mat.setAttribute("aria-hidden", "true");
    header.prepend(mat);
  }
  for (const side of ["left", "right"] as const) {
    const words = lying.filter(word => (sides.get(word.name) ?? "left") === side);
    const list = listOf(side);
    if (!words.length) {
      list.remove();
      continue;
    }
    // A slip already there keeps its place and does not slide in again.
    const there = new Map([...list.children].map(item => [(item as HTMLElement).dataset.name, item]));
    list.replaceChildren(...words.map(word => {
      const kept = there.get(word.name) as HTMLLIElement | undefined;
      const item = kept ?? slipOf(word);
      item.dataset.name = word.name;
      return item;
    }));
    list.querySelectorAll("button").forEach((button, index) => { button.tabIndex = index ? -1 : 0; });
    if (!list.isConnected) mat.before(list);
  }
}

/** The browser's own bar wears what the window's edge does: the mat's color, or the table's. */
function tintBar(): void {
  const mat = document.querySelector("#canvas-mat");
  const color = mat ? getComputedStyle(mat).borderTopColor : getComputedStyle(document.body).getPropertyValue("--table").trim();
  let bar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!bar) {
    bar = document.head.appendChild(document.createElement("meta"));
    bar.name = "theme-color";
  }
  if (color) bar.content = color;
}

function drawEdge(): void {
  setWalled(frameShown() === "box");
  drawWall();
  drawMat();
  tintBar();
}

/** Draw the edge, and keep it with the stage, the line and the reader's choice. */
export function initCanvasEdge(): void {
  if (document.body.dataset.edge !== undefined) return;
  document.body.dataset.edge = "";
  last = getHeldLine();
  onStageChanged(() => {
    drawWall();
    noteSides();
  });
  onHeldLine(line => {
    // The map stands in for a line and takes nothing away from it.
    if (!line) return;
    if (last && line !== last) lying = behind(lying, last, line);
    last = line;
    drawMat();
    noteSides();
  });
  new MutationObserver(drawEdge).observe(document.body, { attributes: true, attributeFilter: ["data-frame", "data-table"] });
  drawEdge();
  noteSides();
}
