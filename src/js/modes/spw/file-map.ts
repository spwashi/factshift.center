// The thread drawn whole, the first step of fractal zoom over a file: each
// line one node, gathered into labelled regions by a feature of the line (its
// operator in front, its lens, or the #> frame it falls under in the file). A
// tap on a line goes in: its anatomy is held, slots and parts and all. The
// thread's map button comes back out and steps through the features, then
// off (TOOLS.md, what d3 offers here).
import { documentOutline } from "./document-outline";
import { enclosingBody, framedRegionId } from "./tree-place";
import { group } from "d3";
import { readLineSlots } from "./line-slots";
import { FORM_NAMES, captionOf, formOf } from "./line-forms";
import { foldHeldBody, getHeldLine, onHeldLine, setHeldLine } from "./held-line";
import { bodyPathOf } from "./brace-folds";
import { setTitleText } from "../../ui/h1";
import { OPERATORS } from "./operators";
import { getNodeCollection, replaceNodeCollection, NODE_MANAGER } from "../../simulation/nodes/nodes";
import { ensureSpwashiInterface } from "../../spwashi/interface";
import { reinitSpwashi } from "../../spwashi/simulation-state";
import { resetStageView, zoomToBox } from "../../simulation/pinch";
import { expressionHeight, lineAnatomy } from "./line-anatomy";
import { clip } from "../../util/fit-text";
import { replaceLinkCollection } from "../../simulation/edges/management";
import { shapeOf } from "../mapfilter/shape";
import { readLine } from "../../vendor/spw-reader/reader.min.js";
import { layoutMode, paletteMode, referencesWord } from "./reading";
import { expressionRows, mapGridForViewport } from "../../../ts/simulation/layout-profile";
import { markColorIndex, wordColorIndex } from "../../../ts/simulation/expression-palette";
import { extractReferences } from "../../../ts/simulation/references";
import { boundDatum } from "../../util/bound-datum";
import { headerLine, isMapRegionId, readFrames, restoreAside, setAsideForMap, type MapEntry, type Stage } from "./map-stage";
import type { FactshiftRegion, FactshiftSimulationLink, FactshiftSimulationNode } from "../../../ts/types/global";

// "shape" gathers the lines built alike (~·[]{,}<>, mapfilter/shape.ts).
// "whole" draws every line whole at once, each in its own cell: the file as one world.
export type MapFeature = "operator" | "lens" | "frame" | "shape" | "whole";
export const MAP_FEATURES: readonly MapFeature[] = ["operator", "lens", "frame", "shape", "whole"];

const NAME_BY_SIGIL = new Map<string, string>(OPERATORS.map(op => [op.sigil, op.name]));
const isMapId = (id: unknown) => /^(map|world):/.test(String(id ?? ""));
const isMapRegion = (region: FactshiftRegion) => isMapRegionId(region.id);
const endId = (end: unknown) => String(typeof end === "object" && end ? (end as FactshiftSimulationNode).id : end);

let shown: string[] = [];
let feature: MapFeature | null = null;
/** The cells on stage, in file order. Identical lines stay separate occurrences. */
let occurrences: Array<{ index: number; line: string; frame: string }> = [];
// The line held when the map opened, held again when it is put away.
let returnTo = "";

export const mapFeature = (): MapFeature | null => feature;

/** Cells of the document map while every line is drawn. Empty for a grouping, and once a line is held. */
export function documentMapOccurrences(): Array<{ index: number; line: string; frame: string }> {
  return feature === "whole" ? occurrences.map(cell => ({ ...cell })) : [];
}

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
    return clip(caption, 24);
  }
  const slots = readLineSlots(line);
  const head = `${slots.word}${slots.mode ? `[${slots.mode}]` : ""}`;
  return head || line;
}

let removeOutline: (() => void) | undefined;

type MapStage = Stage<FactshiftSimulationNode, FactshiftSimulationLink, FactshiftRegion>;
// What the stage held that the map is drawn over, set aside while it is shown (map-stage.ts).
let aside: MapStage | null = null;

/** Set aside all but the map's own, as the map opens; the map's nodes, links and regions are added to what stays. */
function drawMap(nodes: FactshiftSimulationNode[], links: FactshiftSimulationLink[], regions: FactshiftRegion[]): void {
  const spwashi = ensureSpwashiInterface();
  const split = setAsideForMap<FactshiftSimulationNode, FactshiftSimulationLink, FactshiftRegion>({ nodes: getNodeCollection(), links: spwashi.links ?? [], regions: spwashi.regions ?? [] });
  if (!aside) aside = split.aside;
  replaceNodeCollection([...split.stays.nodes, ...nodes.map((node, index) => NODE_MANAGER.processNode(node, split.stays.nodes.length + index))]);
  replaceLinkCollection([...split.stays.links, ...links]);
  spwashi.regions = [...split.stays.regions, ...regions];
}

/** Leave the map: its nodes and its regions go, what it set aside comes back, the camera comes back, and the canvas is the line's again. */
function clearMap(): void {
  removeOutline?.();
  if (framedRegionId() || removeOutline) resetStageView();
  removeOutline = undefined;
  const spwashi = ensureSpwashiInterface();
  const stage: MapStage = {
    nodes: getNodeCollection().filter(node => !isMapId(node.id)),
    links: spwashi.links.filter((link: FactshiftSimulationLink) => !isMapId(endId(link.source)) && !isMapId(endId(link.target))),
    regions: (spwashi.regions ?? []).filter(region => !isMapRegion(region)),
  };
  const back = aside ? restoreAside(stage, aside) : stage;
  aside = null;
  replaceNodeCollection(back.nodes);
  replaceLinkCollection(back.links);
  spwashi.regions = back.regions;
}

/** Every line whole at once, each laid out in its own cell, and each cell a region the camera can frame. */
function showWhole(entries: MapEntry[], width: number, height: number): string {
  const grid = mapGridForViewport(entries.length, { width, height, layoutMode: layoutMode() }, "whole");
  const { cols, rows, marginX, marginTop, marginBottom, cellPad, depth } = grid;
  const minCellW = grid.device === "phone" ? 288 : 336;
  const minCellH = grid.device === "phone" ? 136 : 168;
  const cellW = Math.max(minCellW, (width - marginX * 2) / cols);
  const innerWidth = cellW - cellPad * 2;
  const heights = entries.map(({ line }, index) => expressionHeight(line, innerWidth, depth, `world:L${index}`));
  const layout = expressionRows(heights, cols, Math.max(minCellH, (height - marginTop - marginBottom) / rows), marginTop);
  const nodes: FactshiftSimulationNode[] = [];
  const links: FactshiftSimulationLink[] = [];
  const regions: FactshiftRegion[] = [];
  // Map both bare word heads and `#>` frame anchors to their first line index so
  // both implicit part naming ({verse; chorus}) and explicit written references
  // (@target, ~"#anchor", ~#anchor, part.>) link across cells.
  const heads = new Map<string, number>();
  const frames = new Map<string, number>();
  const naming: FactshiftSimulationLink[] = [];
  const seenCross = new Set<string>();
  entries.forEach(({ line, frame }, index) => {
    const word = bareWord(readLineSlots(line).word).toLowerCase();
    if (word && !heads.has(word)) heads.set(word, index);
    const frameKey = bareWord(frame).toLowerCase();
    if (frameKey && !frames.has(frameKey)) frames.set(frameKey, index);
  });
  entries.forEach(({ line, frame, headers }, index) => {
    const x = marginX + (index % cols) * cellW;
    const { y } = layout.rows[Math.floor(index / cols)];
    const cellH = Math.max(minCellH, heights[index] + 64);
    const previous = entries[index - 1];
    const label = `${frame && previous?.frame !== frame ? `#>${frame} · ` : ""}${headOf(line)}`;
    const limit = Math.floor((cellW - 48) / 8);
    const title = `${index + 1} · ${clip(label, limit)}`;
    regions.push({ id: `world-cell:${index}`, title, x: x + 4, y: y + 4, width: cellW - 8, height: cellH - 8, effects: {}, fixed: true });
    // The frame's #: lines are said under the title of its first cell, above the line drawn in it.
    if (headers.length) {
      regions.push({ id: `world-head:${index}`, title: clip(headerLine(headers), Math.floor((cellW - 18) / (11 * 0.6))), x: x + 4, y: y + 20, width: cellW - 8, height: 16, fill: "none", stroke: "none", effects: {}, fixed: true, outline: true });
    }
    const anatomy = lineAnatomy(line, { x: x + cellPad, y: y + 40, w: innerWidth, h: cellH - 64 }, `world:L${index}`, depth);
    // On a dense overview the simulation can pull labels across the next cell.
    // Keep the planned seats unless the reader explicitly asks references to pull.
    if (entries.length > 4 && referencesWord() !== "near") {
      for (const node of anatomy.nodes) {
        node.fx = node.x;
        node.fy = node.y;
      }
    }
    nodes.push(...anatomy.nodes);
    links.push(...anatomy.links);
    for (const node of anatomy.nodes) {
      const nodeId = String(node.id ?? "");
      const text = String(node.name ?? "");
      if (/:part\d+$/.test(nodeId)) {
        const named = heads.get(bareWord(text).toLowerCase());
        if (named !== undefined && named !== index) {
          const targetId = `world:L${named}:word`;
          const key = `${nodeId}->${targetId}:names`;
          if (!seenCross.has(key)) {
            seenCross.add(key);
            naming.push({ source: nodeId, target: targetId, strength: 0, colorindex: 9, kind: "anatomy + names" });
          }
        }
      }
      // Hidden references draw no tie; drawn or near, a map's cells keep their places (strength 0).
      for (const ref of referencesWord() === "hidden" ? [] : extractReferences(text)) {
        if (ref.kind === "path") continue;
        const lookup = ref.target.toLowerCase();
        const targetIndex = (ref.kind === "anchor" ? frames.get(lookup) : undefined)
          ?? heads.get(lookup)
          ?? frames.get(lookup)
          ?? (lookup.includes(".") ? heads.get(lookup.split(".").pop()!) : undefined);
        if (targetIndex === undefined || targetIndex === index) continue;
        const targetId = `world:L${targetIndex}:word`;
        const key = `${nodeId}->${targetId}:refers`;
        if (seenCross.has(key)) continue;
        seenCross.add(key);
        naming.push({
          source: nodeId,
          target: targetId,
          strength: 0,
          colorindex: ref.kind === "perspective" ? 7 : ref.kind === "anchor" ? 12 : 8,
          kind: "anatomy + refers",
          refText: ref.raw,
          refKind: ref.kind,
        });
      }
    }
    regions.push(...anatomy.regions.filter(region => !(region as { empty?: boolean }).empty).map(region => ({ ...region, fixed: true })));
  });
  // A tie lands only on a line drawn with a word (a set has none).
  const ids = new Set(nodes.map(node => String(node.id)));
  const cross = naming.filter(link => ids.has(String(link.target)));
  links.push(...cross);
  drawMap(nodes, links, regions);
  reinitSpwashi();
  const totalW = cols * cellW;
  const totalH = layout.height;
  const bounds = { x: marginX, y: marginTop, width: totalW, height: totalH };
  const fit = () => zoomToBox(bounds, 20, { top: 36, bottom: 88 }, 0);
  if (entries.length > 1) {
    removeOutline = documentOutline(occurrences, {
      focus: focusCell,
      read: enterCell,
      fit,
    });
  }
  const current = occurrences;
  requestAnimationFrame(() => {
    if (current === occurrences && !framedRegionId()) fit();
  });
  const refNote = cross.length ? ` · ${cross.length} tie${cross.length === 1 ? "" : "s"}` : "";
  return `${entries.length} line${entries.length === 1 ? "" : "s"}, whole${refNote}`;
}

/** Draw these lines (in file order) gathered by a feature, a file's when `file` names it; null takes the map away. */
export function showFileMap(lines: string[], by: MapFeature | null, hold: (line: string) => void, file = ""): string {
  back?.remove();
  back = undefined;
  if (feature === null && by) returnTo = getHeldLine();
  feature = by;
  if (!by) {
    occurrences = [];
    clearMap();
    if (returnTo) hold(returnTo);
    else {
      setTitleText("");
      reinitSpwashi();
    }
    return returnTo ? "map put away; back to the line" : "map put away";
  }
  const entries = readFrames(lines);
  if (!entries.length) {
    feature = null;
    occurrences = [];
    return "no lines in the thread to map";
  }
  shown = entries.map(entry => entry.line);
  occurrences = entries.map((entry, index) => ({ index, line: entry.line, frame: entry.frame }));
  // The map stands in for the line. The address keeps it, so a copy is still the scene.
  setHeldLine("", { address: true, title: false, retain: true });
  clearMap();
  // A file's map is titled for the file, so each file's map has its own hash and kept frames; the thread's is the document map.
  setTitleText(by === "whole" ? (file ? `map · ${file}` : "Document map") : `map · by ${by}`);

  const spwashi = ensureSpwashiInterface();
  const width = spwashi.parameters.width ?? window.innerWidth;
  const height = spwashi.parameters.height ?? window.innerHeight;
  if (by === "whole") {
    goIn = hold;
    restoreMap = () => showFileMap(lines, "whole", hold, file);
    return showWhole(entries, width, height);
  }
  const groups = [...group(entries.map((entry, index) => ({ ...entry, index })), entry => featureOf(entry.line, by, entry.frame))];
  const grid = mapGridForViewport(groups.length, { width, height, layoutMode: layoutMode() }, "cluster");
  const { cols, rows, marginX, marginTop, marginBottom } = grid;
  const cellW = (width - marginX * 2) / cols;
  const cellH = Math.max(96, (height - marginTop - marginBottom) / rows);
  const palette = paletteMode();
  const regions: FactshiftRegion[] = [];
  const nodes: FactshiftSimulationNode[] = [];
  groups.forEach(([key, members], at) => {
    const x = marginX + (at % cols) * cellW + 8;
    const y = marginTop + Math.floor(at / cols) * cellH + 8;
    const w = Math.max(64, cellW - 16);
    const h = Math.max(64, cellH - 16);
    const groupColor = by === "operator" ? (markColorIndex(key[0] ?? "") ?? ((at % 10) + 1)) : (at % 10) + 1;
    regions.push({ id: `map-cluster:${at}`, title: `${key} · ${members.length}`, x, y, width: w, height: h, effects: { gravityStrength: 0.03, friction: 0.9 }, fixed: true });
    members.forEach((member, step) => {
      // A small ring in the region's middle, so the lines settle apart.
      const angle = (2 * Math.PI * step) / Math.max(members.length, 1);
      const spread = Math.min(w, h) * 0.22 * (members.length > 1 ? 1 : 0);
      const cx = x + w / 2 + Math.cos(angle) * spread;
      const cy = y + h / 2 + Math.sin(angle) * spread;
      const slots = readLineSlots(member.line);
      const dotColor = palette === "role"
        ? (at % 10) + 1
        : by === "operator"
          ? groupColor
          : wordColorIndex(slots.word, slots.charge, palette, member.line);
      nodes.push({
        id: `map:${member.index}`,
        identity: `map:${member.index}`,
        name: headOf(member.line),
        kind: "map + line",
        r: grid.device === "phone" ? 13 : 12,
        charge: -40,
        colorindex: dotColor,
        x: cx,
        y: cy,
        anchor: { x: cx, y: cy, strength: 0.08 },
      } as FactshiftSimulationNode);
    });
  });
  drawMap(nodes, [], regions);
  reinitSpwashi();
  goIn = hold;
  return `map by ${by}: ${entries.length} line${entries.length === 1 ? "" : "s"} in ${groups.length} group${groups.length === 1 ? "" : "s"}`;
}

let goIn: ((line: string) => void) | null = null;

let restoreMap: () => void;
let back: HTMLButtonElement | undefined;

function focusCell(index: number): void {
  const cell = ensureSpwashiInterface().regions?.find(region => region.id === `world-cell:${index}`);
  if (cell) zoomToBox(cell, 16, { top: 36, bottom: 88 }, 0);
}

function enterCell(index: number): void {
  const line = shown[index];
  if (!line || !goIn) return;
  const whole = feature === "whole";
  feature = null;
  occurrences = [];
  clearMap();
  goIn(line);
  if (whole) {
    back = document.createElement("button");
    back.id = "document-back";
    back.textContent = `‹ Map · ${index + 1} / ${shown.length}`;
    back.onclick = () => {
      restoreMap();
      focusCell(index);
      document.querySelector<HTMLButtonElement>("#document-nav button")?.focus();
    };
    document.body.append(back);
    back.focus({ preventScroll: true });
  }
}

/**
 * A tap on a mapped line goes in: the map goes, and the line is held whole. A
 * tap on a cluster, or on a held line's own region, frames it with the camera;
 * a tap on it again comes back out. map → cluster → line → region. A tap on a
 * body's title, { } body, folds it to its braces as written, or opens it
 * (brace-folds.ts).
 */
export function initFileMap(): void {
  onHeldLine(line => {
    if (!line) return;
    back?.remove();
    back = undefined;
    if (feature) {
      feature = null;
      occurrences = [];
      clearMap();
    }
  });
  document.addEventListener("click", (event) => {
    const region = boundDatum<FactshiftRegion>((event.target as Element | null)?.closest?.("g.region-group"));
    const foldPath = region?.fold && (event.target as Element).closest?.(".region-fold-hit") ? bodyPathOf(region.id) : null;
    if (region?.fold && foldPath !== null) {
      event.stopImmediatePropagation();
      foldHeldBody(foldPath, region.fold.word);
      return;
    }
    // A map's cluster, or a held line's own region (its body, its scene, a nested body): the next level in.
    // A cell's header line is said under its title, not a region of its own to frame.
    const frameable = region && !region.id.startsWith("world-head:") && ((isMapRegion(region) && feature) || (/^(anatomy|world)/.test(region.id) && !(region as { empty?: boolean }).empty));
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
    enterCell(index);
  }, true);
}
