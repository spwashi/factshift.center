// The quilt under a line, for a reader who has asked for one (reading.ts,
// patchwork): every word on a patch of cloth, cut from where the words and the
// containers stand (view/patchwork.ts, view/cloth.ts). It lies on the table and
// under everything else, and moves with the camera.
//
// It is cut once things are still. While a hand or a force moves a word the
// quilt stays as it was, and the new one is laid over it when the word rests.
//
// A patch wears the cloth of what holds its word, or the one a rule gives it.
// Before a rule reaches further (ui/dress.ts), the patches it would take are
// outlined in dashes, as anything is that is not settled.
import { CLOTH, CLOTH_OF, grainOf, grainTransform, labelColor, scrapColor, type Cloth, type Dye, type PatchworkLook } from "../../ts/simulation/view/cloth";
import { nest, noteBy, quiltFor, type Holder, type Line, type Piece, type Quilt } from "../../ts/simulation/view/patchwork";
import { ruleMatches } from "../../ts/simulation/physics-shader";
import { whoReads } from "../../ts/simulation/reach";
import { braceLines } from "../../ts/simulation/view/braces";
import { CHAR } from "../../ts/simulation/view/faces";
import { isPale } from "../../ts/simulation/view/tables";
import type { FactshiftRegion, FactshiftSimulationNode } from "../../ts/types/global";
import { getSpwashiState } from "../spwashi/state";
import { roomOf } from "./nodes/riding";
import { isLineDrawn, tieEnd } from "./edges/edges";
import { pairOf, wordsBox } from "./rects/region-rects";
import { contrastMode, patchworkWord, tableShown } from "../modes/spw/reading";
import { activeShader } from "../modes/spw/physics-shaders";

const SVG = "http://www.w3.org/2000/svg";
/** How long everything keeps still before the cloth is cut again, and how long the new quilt takes to come up over the old. */
const REST_MS = 140;
const LAY_MS = 240;
/** What a patch's id ends with when it is only there for a container's own words. */
const LABEL = ":label";

const HOLDERS: Record<string, Holder> = { definition: "body", items: "mode", "scene-region": "scene", "concept-region": "concept" };

/** What a container holds things as, or nothing for a region that is no container: a path, a folded body, what a slot reaches. */
function holderOf({ id, title, fold }: FactshiftRegion): Holder | null {
  const slot = /:(definition|items|scene-region|concept-region)$/.exec(id)?.[1] ?? "";
  // A line in a file's map, and the one a rule in hand reads, is a block of its own.
  return fold?.folded || (slot === "items" && !title.includes("[ ]")) ? null : HOLDERS[slot] ?? (/^world-cell:|^reading:frame$/.test(id) ? "line" : null);
}

/** Where a word stands, or is on its way to: a word that rests somewhere else is taken at its word. */
function seatOf(node: FactshiftSimulationNode): { x: number; y: number } {
  const here = { x: node.x ?? 0, y: node.y ?? 0 };
  const seat = node.fx != null && node.fy != null ? { x: node.fx, y: node.fy } : node.anchor;
  const isMoving = Math.abs(node.vx ?? 0) + Math.abs(node.vy ?? 0) > 0.05;
  return seat && (isMoving || Math.hypot(seat.x - here.x, seat.y - here.y) < 2) ? { x: seat.x, y: seat.y } : here;
}

const pieceOf = (node: FactshiftSimulationNode): Piece => ({ id: String(node.id), name: String(node.name ?? ""), box: roomOf(node, seatOf(node)) });

/** A cloth given by a rule, and what that rule has in its brackets. */
interface Dressed { cloth: Cloth; by: string }
/** The cloth a rule gives each word it reads. A rule in hand is read by the line under it, not by itself. */
function dressedNow(): Map<string, Dressed> {
  const dressed = new Map<string, Dressed>();
  const shader = activeShader();
  if (!shader?.rules.some(rule => rule.values.cloth)) return dressed;
  const { nodes = [] } = getSpwashiState();
  const ruleInHand = nodes.some(node => String(node.kind ?? "").startsWith("reading"));
  for (const node of nodes) {
    if (node.rides || (ruleInHand && String(node.kind ?? "").startsWith("anatomy"))) continue;
    // The last that says so, as a shade is read (physics-shader.ts).
    const [rule] = shader.rules.filter(each => each.values.cloth && ruleMatches(each, node)).slice(-1);
    const cloth = rule?.values.cloth;
    if (rule && cloth && cloth !== "own") dressed.set(String(node.id), { cloth, by: rule.selector });
  }
  return dressed;
}

/** The words and the containers, each inside what holds it, to the nearest unit. */
function piecesNow(): Piece[] {
  const { nodes = [], regions = [] } = getSpwashiState();
  const words = nodes.filter(node => !node.rides).map(pieceOf);
  const wells: Piece[] = [];
  const { layout, containerLabels } = document.body.dataset;
  const isCounted = layout !== "typeset" && containerLabels !== "hidden";
  for (const region of regions) {
    const holder = holderOf(region);
    const unread = region.id.endsWith(":rest");
    if ((!holder && !unread) || (region.empty && holder)) continue;
    // Its own words, a body's count over its rim, a title in its corner or a list's marks, stand on a label sewn in for them.
    const label = holder === "line" || holder === "mode" || (holder === "body" && isCounted) ? wordsBox(region) : null;
    if (label) words.push({ id: `${region.id}${LABEL}`, box: label });
    const rise = label && holder === "body" ? label.height : 0;
    const lead = label && holder === "mode" ? label.width : 0;
    const piece = { id: region.id, name: region.title, box: { x: region.x - lead, y: region.y - rise, width: region.width + lead, height: region.height + rise } };
    if (holder) wells.push({ ...piece, holder });
    else words.push(piece);
  }
  for (const { box } of [...words, ...wells]) for (const side of ["x", "y", "width", "height"] as const) box[side] = Math.round(box[side]);
  return nest(words, wells);
}

const signOf = (pieces: readonly Piece[]): string =>
  pieces.map(({ id, name, box, holds }) => `${id} ${name} ${box.x} ${box.y} ${box.width} ${box.height}${holds ? `{${signOf(holds)}}` : ""}`).join("|");
/** What the quilt would be cut from now, and in what. */
const signNow = (pieces: readonly Piece[], dressed: ReadonlyMap<string, Dressed>): string =>
  `${lookShown()} ${dyeShown()} ${[...dressed].map(([id, { cloth, by }]) => `${id} ${cloth} ${by}`).join(" ")} ${signOf(pieces)}`;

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

/** The size what is written on a pattern is set in. */
const NOTE = 11;

/** What a patch is cut from, written by its word where the patch has room: `honeycomb`; and when a rule says so, whose cloth it is: `~ violet`. */
function noteOn(corners: Quilt["edge"], word: Piece["box"], cloth: Cloth, rule: string | null, lines: readonly Line[]): SVGElement[] {
  const said = [rule === null ? "" : whoReads(rule), cloth].filter(Boolean).join(" ");
  const at = noteBy(corners, word, { width: said.length * NOTE * CHAR, height: NOTE }, lines);
  if (!at) return [];
  noted.push(at);
  const note = make("text", { class: rule === null ? "quilt-note" : "quilt-note quilt-rule", x: String(Math.round(at.x)), y: String(Math.round(at.y + NOTE * 0.84)) });
  note.textContent = said;
  return [note];
}

/** The lines a note keeps clear of: from a word to what it holds, a container's own braces, and from word to word. */
function linesNow(): Line[] {
  const { nodes = [], regions = [], links = [] } = getSpwashiState();
  const byId = new Map(nodes.map(node => [String(node.id), node]));
  const lines: Line[] = [];
  for (const region of regions) {
    if (region.empty) continue;
    const word = byId.get(String(region.heldBy ?? ""));
    if (word) lines.push([seatOf(word), tieEnd(region, seatOf(word))]);
    const pair = pairOf(region);
    const { x, y, width, height } = region;
    if (pair) lines.push(...braceLines(pair, "open", x, y, height), ...braceLines(pair, "close", x + width, y, height));
  }
  for (const link of links) {
    const [from, to] = [link.source, link.target].map(end => (typeof end === "object" ? end : byId.get(String(end))));
    if (from && to && !from.rides && !to.rides && isLineDrawn(link)) lines.push([seatOf(from), seatOf(to)]);
  }
  return lines;
}

/** The pattern a quilt is cut by: a line for each seam, and what is folded under on either side of it. */
function drafted(quilt: Quilt, dressed: ReadonlyMap<string, Dressed>, pieces: readonly Piece[], dye: Dye): SVGElement {
  const edge = outline(quilt.edge);
  const seams = quilt.patches.map(({ corners }) => outline(corners)).join("");
  const boxes = new Map<string, Piece["box"]>();
  const gather = (each: Piece): void => (each.holds ? each.holds.forEach(gather) : void boxes.set(each.id, each.box));
  pieces.forEach(gather);
  // A file's map is too small to read this on.
  const isRead = !pieces.some(piece => piece.id.startsWith("world-cell:"));
  const lines = isRead ? linesNow() : [];
  const cut = quilt.patches.filter(({ id, scrap }) => !scrap && !id.endsWith(LABEL));
  return make("g", { class: "quilt" },
    make("defs", {}, light()),
    ...[3, 1.5].map(spread => make("path", { class: "quilt-cast quilt-sheet-cast", d: edge, "stroke-width": String(spread * 2) })),
    make("path", { class: "quilt-paper", d: edge }),
    ...cut.map(({ id, held, corners }) => make("path", { class: "quilt-tint", d: outline(corners), fill: CLOTH[dressed.get(id)?.cloth ?? CLOTH_OF[held]][dye] })),
    make("path", { class: "quilt-turned", d: seams }),
    make("path", { class: "quilt-allowed", d: seams }),
    make("path", { class: "quilt-seam", d: seams }),
    make("path", { d: edge, fill: "url(#cloth-light)" }),
    ...(isRead ? cut : []).flatMap(({ id, held, corners }) => {
      const given = dressed.get(id);
      const word = boxes.get(id);
      return word ? noteOn(corners, word, given?.cloth ?? CLOTH_OF[held], given ? given.by : null, lines) : [];
    }));
}

function drawn(quilt: Quilt, dressed: ReadonlyMap<string, Dressed>, look: PatchworkLook, dye: Dye): SVGElement {
  const prints = new Map<string, SVGElement>();
  const scraps = new Map<string, string>();
  const patches: SVGElement[] = [];
  for (const { id, held, scrap, corners } of quilt.patches) {
    const cloth = dressed.get(id)?.cloth ?? CLOTH_OF[held];
    const d = outline(corners);
    if (scrap || id.endsWith(LABEL)) {
      const color = scrap ? scrapColor(id, cloth, dye) : labelColor(cloth, dye);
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
/** The quilt that is laid, and who in it is dressed by a rule. */
let cut: Quilt | null = null;
let worn: ReadonlyMap<string, Dressed> = new Map();
/** Where the notes on a pattern stand. */
let noted: Piece["box"][] = [];
let asked: readonly string[] | null = null;
let waiting: ReturnType<typeof setTimeout> | undefined;

/** What a word's patch is cut from, and what holds it there; nothing when it has no patch. */
export function patchOf(id: string): { cloth: Cloth; held: Holder; isGiven: boolean } | null {
  const patch = cut?.patches.find(each => each.id === id && !each.scrap);
  return patch ? { cloth: worn.get(id)?.cloth ?? CLOTH_OF[patch.held], held: patch.held, isGiven: worn.has(id) } : null;
}

/** The cloth on the table now, for the lines sewn through it (raked.ts): its edge, and the notes they keep clear of. */
export const clothNow = (): { edge: Quilt["edge"]; notes: readonly Piece["box"][] } | null => cut && { edge: cut.edge, notes: noted };

let told = (): void => {};
/** Whoever draws on the cloth is told when another has been laid. */
export const whenLaid = (tell: () => void): void => void (told = tell);

/** Outline the patches of these words, for who would take a cloth; null takes the outline away. */
export function showAsked(ids: readonly string[] | null): void {
  asked = ids;
  const home = document.querySelector("#patchwork");
  home?.querySelector(".quilt-asked")?.remove();
  const d = (cut?.patches ?? []).filter(patch => !patch.scrap && ids?.includes(patch.id)).map(patch => outline(patch.corners)).join("");
  if (home && d) home.append(make("path", { class: "quilt-asked", d }));
}

/** Cut and lay the quilt for what is on the table now. */
export function lay(): void {
  clearTimeout(waiting);
  waiting = undefined;
  const look = lookShown();
  const under = document.querySelector("#patchwork");
  if (look === "none") {
    under?.remove();
    laid = next = "";
    cut = null;
    told();
    return;
  }
  const dye = dyeShown();
  const pieces = piecesNow();
  const dressed = dressedNow();
  const sign = signNow(pieces, dressed);
  next = sign;
  if (sign === laid && under) return;
  laid = sign;
  cut = quiltFor(pieces);
  worn = dressed;
  noted = [];
  const old = under?.querySelector(":scope > .quilt");
  if (!cut) {
    under?.replaceChildren();
    return;
  }
  const home = under ?? make("g", { id: "patchwork", "aria-hidden": "true" });
  const cloth = look === "pattern" ? drafted(cut, dressed, pieces, dye) : drawn(cut, dressed, look, dye);
  home.append(cloth);
  if (!under) document.querySelector("#simulation .simulation-content")?.prepend(home);
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!old || calm) home.replaceChildren(cloth);
  else {
    void cloth.animate([{ opacity: 0 }, { opacity: 1 }], { duration: LAY_MS, easing: "ease-out" }).finished.then(() => {
      while (home.firstChild && home.firstChild !== cloth && home.contains(cloth)) home.firstChild.remove();
    }, () => {});
  }
  if (asked) showAsked(asked);
  told();
}

/** Called with every frame: cut the cloth again once what lies on it has come to rest somewhere else. */
export function updateQuilt(): void {
  if (patchworkWord() === "none") return;
  const sign = signNow(piecesNow(), dressedNow());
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
