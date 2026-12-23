// The lines raked around the words, for a reader who has asked for them
// (reading.ts, lines): straight across the table, and bent where a word or its
// marks bend them (view/rake.ts). They lie on the table, under everything else,
// and where there is a cloth they are sewn through that and end at its edge.
import { rake, type Raked, type Stone } from "../../ts/simulation/view/rake";
import type { Box, Spot } from "../../ts/simulation/view/framing";
import { leadingActs } from "../../ts/simulation/operator-physics";
import { marksBefore } from "../../ts/simulation/view/slip";
import { onStageChanged } from "../../ts/simulation/stage-mark";
import { getSpwashiState } from "../spwashi/state";
import { linesWord } from "../modes/spw/reading";
import { onStageView, stageView } from "./camera";
import { roomOf } from "./nodes/riding";
import { clothNow, whenLaid } from "./quilt";
import { pairOf, wordsBox } from "./rects/region-rects";

const SVG = "http://www.w3.org/2000/svg";
/** How far the straight lines go past the last word. */
const FAR = 4000;
/** Lines that take no longer than this to rake bend while a word moves; others wait until everything has kept still for a while. */
const QUICK_MS = 12;
const REST_MS = 140;

/** What stands on an empty table (ui/arrival.ts): it is not on the canvas, so its place there is worked out from where the camera is. */
function arrivalNow(): Stone[] {
  const [canvas, arrival] = ["#simulation", "#arrival"].map(each => document.querySelector(each)?.getBoundingClientRect());
  if (!canvas || !arrival) return [];
  const { x, y, k } = stageView();
  return [{ box: { x: (arrival.x - canvas.x - x) / k, y: (arrival.y - canvas.y - y) / k, width: arrival.width / k, height: arrival.height / k } }];
}

interface Laid { stones: Stone[]; pairs: Box[]; cloth: ReturnType<typeof clothNow>; sign: string }
/** Every word there is and the braces around them, to the nearest unit. */
function tableNow(): Laid {
  const { nodes = [], regions = [] } = getSpwashiState();
  const stones: Stone[] = nodes.filter(node => !node.rides).map(node => ({ box: roomOf(node), marks: leadingActs(node).join("") }));
  if (!stones.length) stones.push(...arrivalNow());
  const pairs: Box[] = [];
  for (const region of regions) {
    if (region.empty) continue;
    const { x, y, width, height } = region;
    if (pairOf(region)) pairs.push({ x, y, width, height });
    const words = wordsBox(region);
    if (words) stones.push({ box: words, marks: marksBefore(region.title) });
  }
  for (const { box } of [...stones, ...pairs.map(box => ({ box }))]) for (const side of ["x", "y", "width", "height"] as const) box[side] = Math.round(box[side]);
  const cloth = clothNow();
  for (const box of cloth?.notes ?? []) stones.push({ box });
  return { stones, pairs, cloth, sign: JSON.stringify([stones, pairs, cloth?.edge]) };
}

const tenth = (length: number): number => Math.round(length * 10) / 10;
const at = ({ x, y }: Spot): string => `${tenth(x)} ${tenth(y)}`;
/** A smooth line through its spots: it bends at each, and is halfway to the next when it is straight. */
function curved(spots: readonly Spot[]): string {
  // Told by how far it is from the last spot, which takes a third fewer letters than where it is.
  let [x, y] = [tenth(spots[0]!.x), tenth(spots[0]!.y)];
  const by = (to: Spot): string => `${tenth(to.x - x)} ${tenth(to.y - y)}`;
  let d = `M${x} ${y}`;
  for (let index = 1; index < spots.length; index++) {
    const spot = spots[index]!;
    const next = spots[index + 1];
    if (!next) {
      d += `l${by(spot)}`;
      break;
    }
    const middle = { x: (spot.x + next.x) / 2, y: (spot.y + next.y) / 2 };
    d += `q${by(spot)} ${by(middle)}`;
    // Where that leaves it, or each rounding would be added to the last.
    [x, y] = [tenth(x + tenth(middle.x - x)), tenth(y + tenth(middle.y - y))];
  }
  return d;
}

/** Straight lines drawn together. */
const BUNDLE = 12;

/** Each line, and past the box where anything bends them, straight on across the table. */
function drawn({ lines, gap, box }: Raked): string[] {
  const [left, right] = [box.x, box.x + box.width];
  const each = lines.map(line => {
    const spots = line[0]!.x <= line[line.length - 1]!.x ? line : [...line].reverse();
    const [from, to] = [spots[0]!, spots[spots.length - 1]!];
    return `${from.x < left + 0.5 ? `M${tenth(left - FAR)} ${tenth(from.y)}H${tenth(left)}` : ""}${curved(spots)}${to.x > right - 0.5 ? `h${FAR}` : ""}`;
  });
  const bundles = new Map<number, string>();
  for (let n = Math.ceil((box.y - FAR) / gap); n * gap < box.y + box.height + FAR; n++) {
    if (box.height && n * gap >= box.y && n * gap <= box.y + box.height) continue;
    const bundle = Math.floor(n / BUNDLE);
    bundles.set(bundle, `${bundles.get(bundle) ?? ""}M${tenth(left - FAR)} ${tenth(n * gap)}H${tenth(right + FAR)}`);
  }
  return [...each, ...bundles.values()];
}

function made(): SVGGElement {
  const home = document.createElementNS(SVG, "g");
  home.id = "raked";
  home.setAttribute("aria-hidden", "true");
  const clip = document.createElementNS(SVG, "clipPath");
  clip.id = "raked-cloth";
  clip.append(document.createElementNS(SVG, "path"));
  home.append(clip);
  for (const part of ["groove", "lit"]) {
    const lines = document.createElementNS(SVG, "g");
    lines.classList.add(`rake-${part}`);
    home.append(lines);
  }
  return home;
}

/** Every line is a shape of its own, and only one that has changed is drawn again. */
function draw(home: Element, lines: readonly string[]): void {
  for (const part of home.querySelectorAll(":scope > g")) {
    while (part.childElementCount > lines.length) part.lastElementChild!.remove();
    lines.forEach((d, index) => {
      const line = part.children[index] ?? part.appendChild(document.createElementNS(SVG, "path"));
      if (line.getAttribute("d") !== d) line.setAttribute("d", d);
    });
  }
}

let laid = "";
let next = "";
/** What the last rake took. */
let took = 0;
let waiting: ReturnType<typeof setTimeout> | undefined;

/** Rake what is on the table now. */
export function layRaked(): void {
  clearTimeout(waiting);
  waiting = undefined;
  const under = document.querySelector<SVGGElement>("#raked");
  if (linesWord() !== "raked") {
    under?.remove();
    laid = next = "";
    return;
  }
  const { stones, pairs, cloth, sign } = tableNow();
  next = sign;
  if (sign === laid && under) return;
  laid = sign;
  const begun = performance.now();
  const lines = drawn(rake(stones, pairs));
  took = performance.now() - begun;
  const home = under ?? made();
  draw(home, lines);
  home.querySelector("clipPath path")!.setAttribute("d", cloth ? `M${cloth.edge.map(at).join("L")}Z` : "");
  if (cloth) home.setAttribute("clip-path", "url(#raked-cloth)");
  else home.removeAttribute("clip-path");
  const below = document.querySelector("#patchwork");
  if (below ? below.nextElementSibling !== home : !home.parentElement) {
    if (below) below.after(home);
    else document.querySelector("#simulation .simulation-content")?.prepend(home);
  }
}

/** Called with every frame: the lines bend as a word moves, or where that takes too long, once it rests. */
export function updateRaked(): void {
  if (linesWord() !== "raked") return;
  const { sign } = tableNow();
  if (sign === next) return;
  if (took <= QUICK_MS || !laid) {
    layRaked();
    return;
  }
  next = sign;
  clearTimeout(waiting);
  waiting = setTimeout(layRaked, REST_MS);
}

/** The lines were asked for or put away while the canvas rests. */
export function initRaked(): void {
  new MutationObserver(layRaked).observe(document.body, { attributes: true, attributeFilter: ["data-lines"] });
  whenLaid(layRaked);
  // On an empty table no frame is drawn, and what stands there stays where it is while the camera moves.
  const follow = (): void => {
    if (!getSpwashiState().nodes?.length) layRaked();
  };
  onStageView(follow);
  onStageChanged(follow);
  layRaked();
}
