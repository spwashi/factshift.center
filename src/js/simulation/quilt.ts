// The quilt under a line, for a reader who has asked for one (reading.ts,
// patchwork): every word on a patch of cloth, cut from where the words and the
// containers stand (view/patchwork.ts, view/cloth.ts). It lies on the table and
// under everything else, and moves with the camera.
//
// It is cut once things are still. While a hand or a force moves a word the
// quilt stays as it was, and the new one is laid over it when the word rests.
import { CLOTH, CLOTH_OF, grainOf, grainTransform, scrapColor, type Cloth, type Dye, type PatchworkLook } from "../../ts/simulation/view/cloth";
import { nest, quiltFor, type Holder, type Piece, type Quilt } from "../../ts/simulation/view/patchwork";
import { lookOf } from "../../ts/simulation/view/slip";
import { isPale } from "../../ts/simulation/view/tables";
import type { FactshiftRegion, FactshiftSimulationNode } from "../../ts/types/global";
import { getSpwashiState } from "../spwashi/state";
import { paperOn } from "./nodes/attr/paper";
import { wornBy } from "./nodes/riding";
import { contrastMode, patchworkWord, tableShown } from "../modes/spw/reading";

const SVG = "http://www.w3.org/2000/svg";
/** How long everything keeps still before the cloth is cut again, and how long the new quilt takes to come up over the old. */
const REST_MS = 140;
const LAY_MS = 240;
/** The count that stands on a body's rim, which belongs to it. */
const COUNT_H = 17;
/** The name under a disc. */
const NAME_H = 20;

const HOLDERS: Record<string, Holder> = { definition: "body", items: "mode", "scene-region": "scene", "concept-region": "concept" };

/** What a container holds things as, or nothing for a region that is no container: a path, a folded body, what a slot reaches. */
function holderOf({ id, title, fold }: FactshiftRegion): Holder | null {
  const slot = /:(definition|items|scene-region|concept-region)$/.exec(id)?.[1] ?? "";
  return fold?.folded || (slot === "items" && !title.includes("[ ]")) ? null : HOLDERS[slot] ?? (id.startsWith("world-cell:") ? "line" : null);
}

/** Where a word stands, or is on its way to: a word that rests somewhere else is taken at its word. */
function seatOf(node: FactshiftSimulationNode): { x: number; y: number } {
  const here = { x: node.x ?? 0, y: node.y ?? 0 };
  const seat = node.fx != null && node.fy != null ? { x: node.fx, y: node.fy } : node.anchor;
  const isMoving = Math.abs(node.vx ?? 0) + Math.abs(node.vy ?? 0) > 0.05;
  return seat && (isMoving || Math.hypot(seat.x - here.x, seat.y - here.y) < 2) ? { x: seat.x, y: seat.y } : here;
}

function pieceOf(node: FactshiftSimulationNode): Piece {
  const { x, y } = seatOf(node);
  const id = String(node.id);
  const name = String(node.name ?? "");
  if (lookOf(node) === "disc") {
    const r = node.r ?? 16;
    return { id, name, box: { x: x - Math.max(r, 24), y: y - r, width: Math.max(r, 24) * 2, height: r * 2 + NAME_H } };
  }
  const { w, h } = paperOn(node);
  const { before, after } = wornBy(node);
  return { id, name, box: { x: x - w / 2 - before, y: y - h / 2, width: w + before + after, height: h } };
}

/** The words and the containers, each inside what holds it, to the nearest unit. */
function piecesNow(): Piece[] {
  const { nodes = [], regions = [] } = getSpwashiState();
  const words = nodes.filter(node => !node.rides).map(pieceOf);
  const wells: Piece[] = [];
  for (const region of regions) {
    const holder = holderOf(region);
    const unread = region.id.endsWith(":rest");
    if ((!holder && !unread) || (region.empty && holder)) continue;
    const rise = holder === "body" ? COUNT_H : 0;
    const piece = { id: region.id, name: region.title, box: { x: region.x, y: region.y - rise, width: region.width, height: region.height + rise } };
    if (holder) wells.push({ ...piece, holder });
    else words.push(piece);
  }
  for (const { box } of [...words, ...wells]) for (const side of ["x", "y", "width", "height"] as const) box[side] = Math.round(box[side]);
  return nest(words, wells);
}

const signOf = (pieces: readonly Piece[]): string =>
  pieces.map(({ id, name, box, holds }) => `${id} ${name} ${box.x} ${box.y} ${box.width} ${box.height}${holds ? `{${signOf(holds)}}` : ""}`).join("|");

const make = (tag: string, set: Record<string, string>, ...inside: Element[]): SVGElement => {
  const element = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(set)) element.setAttribute(name, value);
  element.append(...inside);
  return element;
};
const outline = (corners: readonly { x: number; y: number }[]): string =>
  `M${corners.map(({ x, y }) => `${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`).join("L")}Z`;

/** A print, turned one of its ways. Its picture is fetched when the first patch is cut from it. */
function printOf(cloth: Cloth, dye: Dye, grain: number): SVGElement {
  const size = String(CLOTH[cloth].repeat);
  // A hair over its repeat, so no line shows where two meet.
  const over = String(CLOTH[cloth].repeat + 0.6);
  const href = new URL(`../../images/cloth/${cloth}-${dye}.webp`, import.meta.url).href;
  return make("pattern", { id: `cloth-${cloth}-${dye}-${grain}`, patternUnits: "userSpaceOnUse", width: size, height: size, patternTransform: grainTransform(grain) },
    make("image", { href, width: over, height: over, preserveAspectRatio: "none" }));
}

/** The threads a cloth is woven of, over all of them alike. */
const weave = (): SVGElement =>
  make("pattern", { id: "cloth-weave", patternUnits: "userSpaceOnUse", width: "4", height: "4", patternTransform: "rotate(2)" },
    make("path", { class: "weave-under", d: "M1 0v4M3 0v4" }), make("path", { class: "weave-over", d: "M0 1h4M0 3h4" }));

/** The table's lamp, falling across the whole of it from the upper left. */
const light = (): SVGElement =>
  make("linearGradient", { id: "cloth-light", x1: "0.1", y1: "0", x2: "0.9", y2: "1" },
    make("stop", { class: "light-near", offset: "0" }), make("stop", { class: "light-far", offset: "1" }));

function drawn(quilt: Quilt, look: PatchworkLook, dye: Dye): SVGElement {
  const prints = new Map<string, SVGElement>();
  const scraps = new Map<string, string>();
  const patches: SVGElement[] = [];
  for (const { id, held, scrap, corners } of quilt.patches) {
    const cloth = CLOTH_OF[held];
    const d = outline(corners);
    if (scrap) {
      const color = scrapColor(id, held, dye);
      scraps.set(color, (scraps.get(color) ?? "") + d);
      continue;
    }
    let fill: string = CLOTH[cloth][dye];
    if (look === "print") {
      const grain = grainOf(id);
      const key = `${cloth}-${dye}-${grain}`;
      if (!prints.has(key)) prints.set(key, printOf(cloth, dye, grain));
      fill = `url(#cloth-${key})`;
    }
    patches.push(make("path", { d, fill, "data-cloth": cloth }));
  }
  const edge = outline(quilt.edge);
  const seams = quilt.patches.map(({ corners }) => outline(corners)).join("");
  return make("g", { class: "quilt" },
    make("defs", {}, ...prints.values(), weave(), light()),
    ...[4, 2.5, 1].map(spread => make("path", { class: "quilt-cast", d: edge, "stroke-width": String(spread * 2) })),
    make("path", { d: edge, fill: CLOTH.silk[dye] }),
    ...[...scraps].map(([fill, d]) => make("path", { d, fill })),
    ...patches,
    make("path", { d: edge, fill: "url(#cloth-weave)" }),
    ...[15, 9, 4].map(swell => make("path", { class: "quilt-swell", d: seams, "stroke-width": String(swell) })),
    ...["groove", "lit"].map(part => make("path", { class: `quilt-${part}`, d: seams })),
    make("path", { class: "quilt-binding", d: edge }),
    make("path", { d: edge, fill: "url(#cloth-light)" }));
}

/** The cloth as it is drawn: none of it printed for a reader who has asked for more contrast. */
function lookShown(): PatchworkLook {
  const mode = contrastMode();
  const isPlain = mode === "high" || (mode === "auto" && window.matchMedia("(prefers-contrast: more)").matches);
  return isPlain && patchworkWord() === "print" ? "plain" : patchworkWord();
}
const dyeShown = (): Dye => (isPale(tableShown()) ? "day" : "night");

let laid = "";
let next = "";
let waiting: ReturnType<typeof setTimeout> | undefined;

function lay(): void {
  clearTimeout(waiting);
  waiting = undefined;
  const look = lookShown();
  const under = document.querySelector("#patchwork");
  if (look === "none") {
    under?.remove();
    laid = next = "";
    return;
  }
  const dye = dyeShown();
  const pieces = piecesNow();
  const sign = `${look} ${dye} ${signOf(pieces)}`;
  next = sign;
  if (sign === laid && under) return;
  laid = sign;
  const quilt = quiltFor(pieces);
  const old = under?.querySelector(":scope > .quilt:last-child");
  if (!quilt) {
    under?.replaceChildren();
    return;
  }
  const home = under ?? make("g", { id: "patchwork", "aria-hidden": "true" });
  const cloth = drawn(quilt, look, dye);
  home.append(cloth);
  if (!under) document.querySelector("#simulation .simulation-content")?.prepend(home);
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!old || calm) {
    home.replaceChildren(cloth);
    return;
  }
  void cloth.animate([{ opacity: 0 }, { opacity: 1 }], { duration: LAY_MS, easing: "ease-out" }).finished.then(() => {
    while (home.firstChild && home.firstChild !== cloth && home.contains(cloth)) home.firstChild.remove();
  }, () => {});
}

/** Called with every frame: cut the cloth again once what lies on it has come to rest somewhere else. */
export function updateQuilt(): void {
  if (patchworkWord() === "none") return;
  const sign = `${lookShown()} ${dyeShown()} ${signOf(piecesNow())}`;
  if (sign === next) return;
  next = sign;
  clearTimeout(waiting);
  if (laid) waiting = setTimeout(lay, REST_MS);
  else lay();
}

/** The table or the cloth was changed while the canvas rests. */
export function initQuilt(): void {
  new MutationObserver(lay).observe(document.body, { attributes: true, attributeFilter: ["data-patchwork", "data-table", "data-contrast"] });
  lay();
}
