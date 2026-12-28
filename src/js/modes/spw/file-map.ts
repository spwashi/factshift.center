// The thread drawn whole, the first step of fractal zoom over a file: each
// line one node, gathered into labelled regions by a feature of the line (its
// operator in front, its lens, or the #> frame it falls under in the file). A
// tap on a line goes in: its anatomy is held, slots and parts and all. The
// thread's map button comes back out and steps through the features, then
// off (TOOLS.md, what d3 offers here).
import { documentOutline, type DocumentOutlineHandle } from "./document-outline";
import { enclosingBody, framedRegionId } from "./tree-place";
import { group } from "d3";
import { partsOf, readLineSlots } from "./line-slots";
import { FORM_NAMES, captionOf, formOf } from "./line-forms";
import { foldHeldBody, getHeldLine, onHeldLine, setHeldLine } from "./held-line";
import { bodyPathOf } from "./brace-folds";
import { setTitleText } from "../../ui/h1";
import { OPERATORS } from "./operators";
import { weigh } from "../../../ts/simulation/view/weight";
import { getNodeCollection, replaceNodeCollection, NODE_MANAGER } from "../../simulation/nodes/nodes";
import { ensureSpwashiInterface } from "../../spwashi/interface";
import { reinitSpwashi } from "../../spwashi/simulation-state";
import { resetStageView, showWhole, zoomToBox } from "../../simulation/camera";
import { extentOf } from "../../simulation/extent";
import { expressionHeight, lineAnatomy } from "./line-anatomy";
import { clip } from "../../util/fit-text";
import { replaceLinkCollection } from "../../simulation/edges/management";
import { shapeOf } from "../mapfilter/shape";
import { readLine } from "./open-forms.ts";
import { layoutMode, paletteMode, referencesWord } from "./reading";
import { expressionRows, mapGridForViewport } from "../../../ts/simulation/layout-profile";
import { markColorIndex, partColorIndex, wordColorIndex } from "../../../ts/simulation/expression-palette";
import { extractReferences } from "../../../ts/simulation/references";
import { applyFieldDial, buildDocumentField, type FieldLens, type FieldNodeMeta } from "../../../ts/simulation/document-field";
import { clearFieldHulls, setFieldHulls } from "../../simulation/field-hulls";
import { initializeForces, invalidateWellCache } from "../../../ts/simulation/forces";
import { boundDatum } from "../../util/bound-datum";
import { headerLine, isMapRegionId, readFrames, restoreAside, setAsideForMap, type MapEntry, type Stage } from "./map-stage";
import type { FactshiftRegion, FactshiftSimulationLink, FactshiftSimulationNode } from "../../../ts/types/global";

// "field" is the interpretive d3 physics constellation (derived gravity wells,
// live reference springs, dynamic polygonHull membranes, in-place focal bloom,
// Order <-> Field tension dial, and four interpretive lenses).
// "whole" draws every line literally in its own grid cell.
export type MapFeature = "field" | "operator" | "lens" | "frame" | "shape" | "whole";
export const MAP_FEATURES: readonly MapFeature[] = ["field", "operator", "lens", "frame", "shape", "whole"];

const NAME_BY_SIGIL = new Map<string, string>(OPERATORS.map(op => [op.sigil, op.name]));
const isMapId = (id: unknown) => /^(map|world|field|field-bloom):/.test(String(id ?? ""));
const isMapRegion = (region: FactshiftRegion) => isMapRegionId(region.id);
const endId = (end: unknown) => String(typeof end === "object" && end ? (end as FactshiftSimulationNode).id : end);

let shown: string[] = [];
let feature: MapFeature | null = null;
/** The cells on stage, in file order. Identical lines stay separate occurrences. */
let occurrences: Array<{ index: number; line: string; frame: string }> = [];
// The line held when the map opened, held again when it is put away.
let returnTo = "";
let currentLines: string[] = [];
let currentFile = "";
let fieldBlend = 0.72;
let fieldLens: FieldLens = "topology";
let fieldMeta: FieldNodeMeta[] = [];
let fieldLinks: FactshiftSimulationLink[] = [];
let fieldStage: { width: number; height: number } = { width: 1200, height: 800 };
let bloomedIndex = -1;

export const mapFeature = (): MapFeature | null => feature;

/** Cells of the document map while the document is open in field or whole view. */
export function documentMapOccurrences(): Array<{ index: number; line: string; frame: string }> {
  return feature === "whole" || feature === "field" ? occurrences.map(cell => ({ ...cell })) : [];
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

let outlineHandle: DocumentOutlineHandle | undefined;

type MapStage = Stage<FactshiftSimulationNode, FactshiftSimulationLink, FactshiftRegion>;
// What the stage held that the map is drawn over, set aside while it is shown (map-stage.ts).
let aside: MapStage | null = null;

/** Set aside all but the map's own, as the map opens; the map's nodes, links and regions are added to what stays, and the camera shows them whole. */
function drawMap(nodes: FactshiftSimulationNode[], links: FactshiftSimulationLink[], regions: FactshiftRegion[]): void {
  const spwashi = ensureSpwashiInterface();
  const split = setAsideForMap<FactshiftSimulationNode, FactshiftSimulationLink, FactshiftRegion>({ nodes: getNodeCollection(), links: spwashi.links ?? [], regions: spwashi.regions ?? [] });
  if (!aside) aside = split.aside;
  replaceNodeCollection([...split.stays.nodes, ...nodes.map((node, index) => NODE_MANAGER.processNode(node, split.stays.nodes.length + index))]);
  replaceLinkCollection([...split.stays.links, ...links]);
  spwashi.regions = [...split.stays.regions, ...regions];
  showWhole(extentOf(nodes, regions), "map");
}

/** Leave the map: its nodes and its regions go, what it set aside comes back, the camera comes back, and the canvas is the line's again. */
function clearMap(): void {
  outlineHandle?.remove();
  clearFieldHulls();
  bloomedIndex = -1;
  fieldMeta = [];
  fieldLinks = [];
  if (framedRegionId() || outlineHandle) {
    showWhole(null);
    resetStageView();
  }
  outlineHandle = undefined;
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

/** Collapse any in-place focal bloom in the Document Field, restoring the host disc's free seat. */
function collapseBloom(reheat = true): void {
  if (bloomedIndex < 0) return;
  const prevId = `field:L${bloomedIndex}`;
  const prevMeta = fieldMeta[bloomedIndex];
  bloomedIndex = -1;
  const spwashi = ensureSpwashiInterface();
  const nodes = getNodeCollection().filter(n => !String(n.id ?? "").startsWith("field-bloom:"));
  for (const n of nodes) {
    if (String(n.id) === prevId) {
      n.fx = null;
      n.fy = null;
      n.selected = false;
      if (prevMeta) n.collisionRadius = prevMeta.baseRadius + 16;
    }
  }
  const links = (spwashi.links ?? []).filter(l => !String(endId(l.source)).startsWith("field-bloom:") && !String(endId(l.target)).startsWith("field-bloom:"));
  replaceNodeCollection(nodes);
  replaceLinkCollection(links);
  outlineHandle?.sync(-1);
  if (reheat) reinitSpwashi();
}

/**
 * In-place focal bloom: unfold a document line's `[mode]`, `(scene)`, `<concept>`,
 * and `{ }` body parts radially around its disc while neighbors smoothly give
 * way via `forceCollide` and all cross-line citation links stay live.
 */
function bloomFieldLine(index: number, zoom = false): void {
  if (feature !== "field") {
    focusCell(index);
    return;
  }
  const same = bloomedIndex === index;
  collapseBloom(false);
  if (same || index < 0 || index >= shown.length) {
    reinitSpwashi();
    return;
  }
  const spwashi = ensureSpwashiInterface();
  const baseNodes = getNodeCollection();
  const hostId = `field:L${index}`;
  const host = baseNodes.find(n => String(n.id) === hostId);
  if (!host) return;
  bloomedIndex = index;

  const hx = host.x ?? fieldStage.width / 2;
  const hy = host.y ?? fieldStage.height / 2;
  const hr = host.r ?? 24;
  host.fx = hx;
  host.fy = hy;
  host.selected = true;
  host.collisionRadius = hr + 88;

  const line = shown[index];
  const slots = readLineSlots(line);
  const petals: Array<{ suffix: string; label: string; colorindex: number; role: string }> = [];
  if (slots.mode) petals.push({ suffix: "mode", label: `[${clip(slots.mode, 18)}]`, colorindex: 9, role: "mode" });
  if (slots.scene) petals.push({ suffix: "scene", label: `(${clip(slots.scene, 18)})`, colorindex: 12, role: "scene" });
  if (slots.body) {
    partsOf(slots.body).slice(0, 8).forEach((part, i) => {
      petals.push({ suffix: `part${i}`, label: clip(part, 18), colorindex: partColorIndex(part, paletteMode()), role: "part" });
    });
  }
  if (slots.concept) petals.push({ suffix: "concept", label: `<${clip(slots.concept, 18)}>`, colorindex: 8, role: "concept" });

  const bloomNodes: FactshiftSimulationNode[] = [];
  const bloomLinks: FactshiftSimulationLink[] = [];
  const ring = hr + 64;
  petals.forEach((petal, i) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / Math.max(1, petals.length);
    const px = hx + Math.cos(angle) * ring;
    const py = hy + Math.sin(angle) * ring;
    const pid = `field-bloom:L${index}:${petal.suffix}`;
    bloomNodes.push(NODE_MANAGER.processNode({
      id: pid,
      identity: pid,
      name: petal.label,
      kind: `map + field + ${petal.role}`,
      r: petal.role === "concept" ? 18 : 14,
      collisionRadius: 24,
      mass: 0.9,
      charge: -90,
      colorindex: petal.colorindex,
      x: px,
      y: py,
      anchor: { x: px, y: py, strength: 0.14 },
    } as FactshiftSimulationNode, baseNodes.length + i));
    bloomLinks.push({
      source: hostId,
      target: pid,
      kind: "field + holds",
      colorindex: petal.colorindex,
      distance: ring,
      strength: 0.52,
    } as FactshiftSimulationLink);
  });

  replaceNodeCollection([...baseNodes, ...bloomNodes]);
  replaceLinkCollection([...(spwashi.links ?? []), ...bloomLinks]);
  reinitSpwashi();
  outlineHandle?.sync(index);
  if (zoom) {
    const pad = ring + 90;
    zoomToBox({ x: hx - pad, y: hy - pad, width: pad * 2, height: pad * 2 }, 24);
  }
}

function activeSceneWord(): string {
  try {
    return new URLSearchParams(window.location.search).get("scene") || "field";
  } catch {
    return "field";
  }
}

/** Retune Order <-> Field tension or interpretive physics lens live without rebuilding DOM. */
function retuneField(nextBlend: number, nextLens: FieldLens): void {
  if (feature !== "field") return;
  fieldBlend = Math.max(0, Math.min(1, nextBlend));
  fieldLens = nextLens;
  const nodes = getNodeCollection().filter(n => String(n.id ?? "").startsWith("field:L"));
  const nextHulls = applyFieldDial(nodes, fieldLinks, fieldMeta, fieldStage, { blend: fieldBlend, lens: fieldLens, scene: activeSceneWord() });
  setFieldHulls(nextHulls, (_group, box) => zoomToBox(box, 28));
  invalidateWellCache();
  initializeForces();
  const sim = ensureSpwashiInterface().simulationState.instance;
  sim?.alpha(0.42).restart();
}

/** Interpretive Document Field: derived gravity wells, real cross-line springs, soft hulls, and focal bloom. */
function drawField(entries: MapEntry[], width: number, height: number): string {
  fieldStage = { width, height };
  const graph = buildDocumentField(entries, fieldStage, { blend: fieldBlend, lens: fieldLens, palette: paletteMode(), scene: activeSceneWord() });
  fieldMeta = graph.meta;
  fieldLinks = graph.links;
  bloomedIndex = -1;

  setFieldHulls(graph.hullGroups, (_group, box) => zoomToBox(box, 28));
  if (entries.length > 1) {
    outlineHandle = documentOutline(occurrences, {
      mode: "field",
      blend: fieldBlend,
      lens: fieldLens,
      onToggleMode: () => { if (goIn) showFileMap(currentLines, "whole", goIn, currentFile); },
      onBlend: (next) => retuneField(next, fieldLens),
      onLens: (next) => retuneField(fieldBlend, next),
      getActiveIndex: () => bloomedIndex,
      focus: (index) => bloomFieldLine(index, true),
      read: enterCell,
      fit: () => { collapseBloom(); resetStageView(); },
    });
  }
  drawMap(graph.nodes, graph.links, []);
  reinitSpwashi();
  const { hubs, ties, orphans } = graph.stats;
  const parts = [`${entries.length} lines`, fieldLens];
  if (hubs) parts.push(`${hubs} hub${hubs === 1 ? "" : "s"}`);
  if (ties) parts.push(`${ties} tie${ties === 1 ? "" : "s"}`);
  if (orphans) parts.push(`${orphans} rim`);
  return parts.join(" · ");
}

/** Every line whole at once, each laid out in its own cell, and each cell a region the camera can frame. */
function drawWhole(entries: MapEntry[], width: number, height: number): string {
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
    weigh(anatomy.nodes).forEach((weight, at) => { anatomy.nodes[at].weight = weight; });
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
  // The outline's strip lies over the stage: it is there before the map is framed.
  if (entries.length > 1) {
    outlineHandle = documentOutline(occurrences, {
      mode: "whole",
      onToggleMode: () => { if (goIn) showFileMap(currentLines, "field", goIn, currentFile); },
      focus: focusCell,
      read: enterCell,
      fit: resetStageView,
    });
  }
  drawMap(nodes, links, regions);
  reinitSpwashi();
  const refNote = cross.length ? ` · ${cross.length} tie${cross.length === 1 ? "" : "s"}` : "";
  return `${entries.length} line${entries.length === 1 ? "" : "s"}, whole${refNote}`;
}

/** Dismiss any active document map/field without restoring a previous line. */
export function dismissFileMap(): void {
  back?.remove();
  back = undefined;
  returnTo = "";
  feature = null;
  occurrences = [];
  clearMap();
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
  currentLines = [...lines];
  currentFile = file;
  occurrences = entries.map((entry, index) => ({ index, line: entry.line, frame: entry.frame }));
  // The map stands in for the line. The address keeps it, so a copy is still the scene.
  setHeldLine("", { address: true, title: false, retain: true });
  clearMap();
  // A file's map is titled for the file, so each file's map has its own hash and kept frames; the thread's is the document map.
  setTitleText(by === "field" ? (file ? `field · ${file}` : "Document field") : by === "whole" ? (file ? `map · ${file}` : "Document map") : `map · by ${by}`);

  const spwashi = ensureSpwashiInterface();
  const width = spwashi.parameters.width ?? window.innerWidth;
  const height = spwashi.parameters.height ?? window.innerHeight;
  if (by === "field") {
    goIn = hold;
    restoreMap = () => showFileMap(lines, "field", hold, file);
    return drawField(entries, width, height);
  }
  if (by === "whole") {
    goIn = hold;
    restoreMap = () => showFileMap(lines, "whole", hold, file);
    return drawWhole(entries, width, height);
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
  if (cell) zoomToBox(cell, 16);
}

function enterCell(index: number): void {
  const line = shown[index];
  if (!line || !goIn) return;
  const fromDoc = feature === "whole" || feature === "field";
  const wasField = feature === "field";
  feature = null;
  occurrences = [];
  clearMap();
  goIn(line);
  if (fromDoc) {
    back = document.createElement("button");
    back.id = "document-back";
    back.textContent = `‹ ${wasField ? "Field" : "Map"} · ${index + 1} / ${shown.length}`;
    back.onclick = () => {
      restoreMap();
      if (wasField) bloomFieldLine(index, true);
      else focusCell(index);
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
    const group = (event.target as Element | null)?.closest?.('g.node-group[data-node-id^="map:"], g.node-group[data-node-id^="world:"], g.node-group[data-node-id^="field:"], g.node-group[data-node-id^="field-bloom:"]');
    if (!group || !goIn) return;
    const id = group.getAttribute("data-node-id") ?? "";
    // In Document Field: tapping a field disc blooms its anatomy in place; tapping a bloom petal enters full single-line mode.
    if (id.startsWith("field:L")) {
      const index = Number(/^field:L(\d+)/.exec(id)?.[1]);
      if (Number.isNaN(index)) return;
      event.stopImmediatePropagation();
      event.preventDefault();
      bloomFieldLine(index);
      return;
    }
    if (id.startsWith("field-bloom:L")) {
      const index = Number(/^field-bloom:L(\d+)/.exec(id)?.[1]);
      if (Number.isNaN(index)) return;
      event.stopImmediatePropagation();
      event.preventDefault();
      enterCell(index);
      return;
    }
    // map:<i> is a line's dot; world:L<i>:… is any node of a line drawn whole.
    const index = id.startsWith("map:") ? Number(id.slice(4)) : Number(/^world:L(\d+)/.exec(id)?.[1]);
    const line = shown[index];
    if (!line) return;
    event.stopImmediatePropagation();
    event.preventDefault();
    enterCell(index);
  }, true);
  document.addEventListener("dblclick", (event) => {
    const group = (event.target as Element | null)?.closest?.('g.node-group[data-node-id^="field:L"]');
    if (!group || !goIn) return;
    const index = Number(/^field:L(\d+)/.exec(group.getAttribute("data-node-id") ?? "")?.[1]);
    if (Number.isNaN(index)) return;
    event.stopImmediatePropagation();
    event.preventDefault();
    enterCell(index);
  }, true);
}
