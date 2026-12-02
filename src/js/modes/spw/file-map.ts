// The thread drawn whole, the first step of fractal zoom over a file: each
// line one node, gathered into labelled regions by a feature of the line (its
// operator in front, its lens, or the #> frame it falls under in the file). A
// tap on a line goes in: its anatomy is held, slots and parts and all. The
// thread's map button comes back out and steps through the features, then
// off (TOOLS.md, what d3 offers here).
import { enclosingBody, framedRegionId } from "./tree-place";
import { group } from "d3";
import { readLineSlots } from "./line-slots";
import { FORM_NAMES, captionOf, formOf } from "./line-forms";
import { foldHeldBody, getHeldLine, setHeldLine } from "./held-line";
import { bodyPathOf } from "./brace-folds";
import { setTitleText } from "../../ui/h1";
import { OPERATORS } from "./operators";
import { getNodeCollection, replaceNodeCollection, NODE_MANAGER } from "../../simulation/nodes/nodes";
import { ensureSpwashiInterface } from "../../spwashi/interface";
import { reinitSpwashi } from "../../spwashi/simulation-state";
import { resetStageView, zoomToBox } from "../../simulation/pinch";
import { lineAnatomy } from "./line-anatomy";
import { replaceLinkCollection } from "../../simulation/edges/management";
import { shapeOf } from "../mapfilter/shape";
import { readLine } from "../../vendor/spw-reader/reader.min.js";
import type { FactshiftRegion, FactshiftSimulationLink, FactshiftSimulationNode } from "../../../ts/types/global";

// "shape" gathers the lines built alike (~·[]{,}<>, mapfilter/shape.ts).
// "whole" draws every line whole at once, each in its own cell: the file as one world.
export type MapFeature = "operator" | "lens" | "frame" | "shape" | "whole";
export const MAP_FEATURES: readonly MapFeature[] = ["operator", "lens", "frame", "shape", "whole"];

const NAME_BY_SIGIL = new Map<string, string>(OPERATORS.map(op => [op.sigil, op.name]));
const isMapId = (id: unknown) => /^(map|world):/.test(String(id ?? ""));
const isMapRegion = (region: FactshiftRegion) => /^(map-cluster|world-cell|world):/.test(region.id);
const endId = (end: unknown) => String(typeof end === "object" && end ? (end as FactshiftSimulationNode).id : end);
const isAnatomy = (node: FactshiftSimulationNode) => String(node.id ?? "").startsWith("anatomy:");

let shown: string[] = [];
let feature: MapFeature | null = null;
// The line held when the map opened, held again when it is put away.
let returnTo = "";

export const mapFeature = (): MapFeature | null => feature;

/** A word without its marks, as a file's lines name each other: .verse, ^chorus and verse are one name. */
const bareWord = (word: string): string => word.replace(/^[~?!*.^#@&=%$]+/, "").replace(/^"(.*)"$/, "$1").trim();

/** What a line is, by one feature; the frame needs the #> header it falls under. */
function featureOf(line: string, by: MapFeature, frame: string): string {
  if (by === "frame") return frame || "no frame";
  // A binding is gathered by its value (steps = path{…} by path{…}'s mark, lens and shape).
  const bound = formOf(line);
  if (bound.kind === "binding") return featureOf(bound.value, by, frame);
  if (bound.kind !== "line" && bound.kind !== "header") return by === "shape" ? FORM_NAMES[bound.kind] : `no ${by === "lens" ? "lens" : "mark"}`;
  if (by === "shape") return shapeOf(readLine(line.trim())).kind || "no shape";
  const slots = readLineSlots(line);
  if (by === "lens") return slots.mode ? `[${slots.mode}]` : "no lens";
  const mark = slots.word.match(/^[~?!*.^#@&=%$]/)?.[0] ?? "";
  return mark ? `${mark} ${NAME_BY_SIGIL.get(mark) ?? ""}`.trim() : "no mark";
}

/** A line's head, as its node's title: its word with its mark, its lens; a binding's name, a statement's form. */
function headOf(line: string): string {
  const form = formOf(line);
  if (form.kind === "binding") return `${form.marks}${form.name} ${form.op}`;
  if (form.kind !== "line" && form.kind !== "header") {
    const caption = captionOf(line, form).split("\n")[0];
    return caption.length > 24 ? `${caption.slice(0, 23)}…` : caption;
  }
  const slots = readLineSlots(line);
  const head = `${slots.word}${slots.mode ? `[${slots.mode}]` : ""}`;
  return head || line;
}

/** Leave the map: its nodes and its regions go, the camera comes back, and the canvas is the line's again. */
function clearMap(): void {
  if (framedRegionId()) resetStageView();
  const spwashi = ensureSpwashiInterface();
  replaceNodeCollection(getNodeCollection().filter(node => !isMapId(node.id)));
  replaceLinkCollection(spwashi.links.filter((link: FactshiftSimulationLink) => !isMapId(endId(link.source)) && !isMapId(endId(link.target))));
  spwashi.regions = (spwashi.regions ?? []).filter(region => !isMapRegion(region));
}

/** Every line whole at once, each laid out in its own cell, and each cell a region the camera can frame. */
function showWhole(entries: Array<{ line: string; frame: string }>, width: number, height: number): string {
  const spwashi = ensureSpwashiInterface();
  const cols = Math.ceil(Math.sqrt(entries.length * (width / Math.max(height, 1))));
  const rows = Math.ceil(entries.length / cols);
  const margin = 40;
  const cellW = (width - margin * 2) / cols;
  const cellH = (height - margin * 2) / rows;
  // Past four lines, each is drawn at the scale of a nested line, so the cells hold them.
  const depth = entries.length > 4 ? 1 : 0;
  const nodes: FactshiftSimulationNode[] = [];
  const links: FactshiftSimulationLink[] = [];
  const regions: FactshiftRegion[] = [];
  // A part that names another line of the file by its word (a song's
  // {verse; chorus} and its .verse and ^chorus lines) is tied to that line's
  // word: the file's structure across its cells, drawn only.
  const heads = new Map<string, number>();
  const naming: FactshiftSimulationLink[] = [];
  entries.forEach(({ line }, index) => {
    const word = bareWord(readLineSlots(line).word);
    if (word && !heads.has(word)) heads.set(word, index);
  });
  entries.forEach(({ line, frame }, index) => {
    const x = margin + (index % cols) * cellW;
    const y = margin + Math.floor(index / cols) * cellH;
    const previous = entries[index - 1];
    const title = `${frame && previous?.frame !== frame ? `#>${frame} · ` : ""}${headOf(line)}`;
    regions.push({ id: `world-cell:${index}`, title, x: x + 4, y: y + 4, width: cellW - 8, height: cellH - 8, effects: {}, fixed: true });
    const anatomy = lineAnatomy(line, { x: x + 12, y: y + 22, w: cellW - 24, h: cellH - 34 }, `world:L${index}`, depth);
    nodes.push(...anatomy.nodes);
    links.push(...anatomy.links);
    for (const node of anatomy.nodes) {
      if (!/:part\d+$/.test(String(node.id))) continue;
      const named = heads.get(bareWord(String(node.name ?? "")));
      if (named !== undefined && named !== index) naming.push({ source: node.id!, target: `world:L${named}:word`, strength: 0, colorindex: 9, kind: "anatomy + names" });
    }
    regions.push(...anatomy.regions.filter(region => !(region as { empty?: boolean }).empty).map(region => ({ ...region, fixed: true })));
  });
  // A tie lands only on a line drawn with a word (a set has none).
  const ids = new Set(nodes.map(node => String(node.id)));
  links.push(...naming.filter(link => ids.has(String(link.target))));
  const kept = getNodeCollection().filter(node => !isMapId(node.id) && !String(node.kind ?? "").includes("anatomy"));
  replaceNodeCollection([...kept, ...nodes.map((node, index) => NODE_MANAGER.processNode(node, kept.length + index))]);
  replaceLinkCollection([...spwashi.links.filter((link: FactshiftSimulationLink) => !String(link.kind ?? "").includes("anatomy") && !isMapId(endId(link.source)) && !isMapId(endId(link.target))), ...links]);
  spwashi.regions = [...(spwashi.regions ?? []).filter(region => !isMapRegion(region) && !region.id.startsWith("anatomy")), ...regions];
  reinitSpwashi();
  return `${entries.length} line${entries.length === 1 ? "" : "s"}, whole`;
}

/** Draw these lines (in file order) gathered by a feature; null takes the map away. */
export function showFileMap(lines: string[], by: MapFeature | null, hold: (line: string) => void): string {
  if (feature === null && by) returnTo = getHeldLine();
  feature = by;
  if (!by) {
    clearMap();
    if (returnTo) hold(returnTo);
    else {
      setTitleText("");
      reinitSpwashi();
    }
    return returnTo ? "map put away; back to the line" : "map put away";
  }
  const entries: Array<{ line: string; frame: string }> = [];
  let frame = "";
  for (const line of lines) {
    if (line.startsWith("#>")) {
      frame = line.slice(2).trim() || line;
      continue;
    }
    if (line.startsWith("#:")) continue;
    entries.push({ line, frame });
  }
  if (!entries.length) {
    feature = null;
    return "no lines in the thread to map";
  }
  shown = entries.map(entry => entry.line);
  // The map stands in for the line. The address keeps it, so a copy is still the scene.
  setHeldLine("", { address: true, title: false, retain: true });
  clearMap();
  setTitleText(by === "whole" ? "the file, whole" : `map · by ${by}`);

  const spwashi = ensureSpwashiInterface();
  const width = spwashi.parameters.width ?? window.innerWidth;
  const height = spwashi.parameters.height ?? window.innerHeight;
  if (by === "whole") {
    goIn = hold;
    return showWhole(entries, width, height);
  }
  const groups = [...group(entries.map((entry, index) => ({ ...entry, index })), entry => featureOf(entry.line, by, entry.frame))];
  const cols = Math.ceil(Math.sqrt(groups.length));
  const rows = Math.ceil(groups.length / cols);
  const margin = 48;
  const cellW = (width - margin * 2) / cols;
  const cellH = (height - margin * 2) / rows;
  const regions: FactshiftRegion[] = [];
  const nodes: FactshiftSimulationNode[] = [];
  groups.forEach(([key, members], at) => {
    const x = margin + (at % cols) * cellW + 8;
    const y = margin + Math.floor(at / cols) * cellH + 8;
    const w = cellW - 16;
    const h = cellH - 16;
    regions.push({ id: `map-cluster:${at}`, title: `${key} · ${members.length}`, x, y, width: w, height: h, effects: { gravityStrength: 0.03, friction: 0.9 }, fixed: true });
    members.forEach((member, step) => {
      // A small ring in the region's middle, so the lines settle apart.
      const angle = (2 * Math.PI * step) / Math.max(members.length, 1);
      const spread = Math.min(w, h) * 0.22 * (members.length > 1 ? 1 : 0);
      const cx = x + w / 2 + Math.cos(angle) * spread;
      const cy = y + h / 2 + Math.sin(angle) * spread;
      nodes.push({
        id: `map:${member.index}`,
        identity: `map:${member.index}`,
        name: headOf(member.line),
        kind: "map + line",
        r: 12,
        charge: -40,
        colorindex: (at % 10) + 1,
        x: cx,
        y: cy,
        anchor: { x: cx, y: cy, strength: 0.08 },
      } as FactshiftSimulationNode);
    });
  });
  const kept = getNodeCollection().filter(node => !isAnatomy(node) && !isMapId(node.id));
  replaceNodeCollection([...kept, ...nodes.map((node, index) => NODE_MANAGER.processNode(node, kept.length + index))]);
  spwashi.regions = [...(spwashi.regions ?? []).filter(region => !isMapRegion(region)), ...regions];
  reinitSpwashi();
  goIn = hold;
  return `map by ${by}: ${entries.length} line${entries.length === 1 ? "" : "s"} in ${groups.length} group${groups.length === 1 ? "" : "s"}`;
}

let goIn: ((line: string) => void) | null = null;

/**
 * A tap on a mapped line goes in: the map goes, and the line is held whole. A
 * tap on a cluster, or on a held line's own region, frames it with the camera;
 * a tap on it again comes back out. map → cluster → line → region. A tap on a
 * body's title, { } body, folds it to its braces as written, or opens it
 * (brace-folds.ts).
 */
export function initFileMap(): void {
  document.addEventListener("click", (event) => {
    const regionGroup = (event.target as Element | null)?.closest?.("g.region-group") as (Element & { __data__?: FactshiftRegion }) | null;
    const region = regionGroup?.__data__;
    const foldPath = region?.fold && (event.target as Element).closest?.(".region-fold-hit") ? bodyPathOf(region.id) : null;
    if (region?.fold && foldPath !== null) {
      event.stopImmediatePropagation();
      foldHeldBody(foldPath, region.fold.word);
      return;
    }
    // A map's cluster, or a held line's own region (its body, its scene, a nested body): the next level in.
    const frameable = region && ((isMapRegion(region) && feature) || (/^(anatomy|world)/.test(region.id) && !(region as { empty?: boolean }).empty));
    if (region && frameable) {
      event.stopImmediatePropagation();
      // A tap on the framed region again comes back out, however it came to be framed.
      if (framedRegionId() === region.id) {
        const regions = ensureSpwashiInterface().regions ?? [];
        const parent = region.fold && enclosingBody(region, new Map(regions.map(each => [each.id, each])));
        if (parent) zoomToBox(parent);
        else resetStageView();
      } else zoomToBox(region);
      return;
    }
    const group = (event.target as Element | null)?.closest?.('g.node-group[data-node-id^="map:"], g.node-group[data-node-id^="world:"]');
    if (!group || !goIn) return;
    // map:<i> is a line's dot; world:L<i>:… is any node of a line drawn whole.
    const id = group.getAttribute("data-node-id") ?? "";
    const index = id.startsWith("map:") ? Number(id.slice(4)) : Number(/^world:L(\d+)/.exec(id)?.[1]);
    const line = shown[index];
    if (!line) return;
    event.stopImmediatePropagation();
    event.preventDefault();
    feature = null;
    clearMap();
    goIn(line);
  }, true);
}
