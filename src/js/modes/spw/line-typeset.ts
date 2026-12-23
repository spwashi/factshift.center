// The held line set as a page of type (=layout[typeset]). The reading is laid
// out as ever (line-anatomy.ts), and its slips and braces are given new places
// here: ts/simulation/view/typeset.ts composes the page from their sizes alone.
import { paperFor } from "../../simulation/nodes/attr/paper";
import { CHAR, charsOf } from "../../../ts/simulation/view/faces";
import { CLOSE, lookOf, roomBefore, sheetOf, tabOf, tabSeat } from "../../../ts/simulation/view/slip";
import { settingFor, TAB, TEXT, TITLE, typeset, UNIT, type Group, type Piece, type Setting } from "../../../ts/simulation/view/typeset";
import { wordsHeight, wordsOf } from "../../../ts/simulation/view/picture";
import type { Pair } from "../../../ts/simulation/view/braces";
import type { FactshiftRegion, FactshiftSimulationNode } from "../../../ts/types/global";
import type { Anatomy } from "./line-anatomy";
import { keptRegion } from "./region-overrides";

interface Box { x: number; y: number; w: number; h: number }

// How firmly a word keeps to its edge and to its baseline.
const TO_EDGE = 0.6;
const TO_LINE = 0.75;
// How far in from its corner an outline's name is written (rects/region-rects.ts).
const CORNER = 6;
// A phrase stays on one row up to a line's comfortable length.
const PHRASE = 44;
const SLOTS: ReadonlyArray<[string, Pair]> = [["definition", "{"], ["items", "["], ["scene-region", "("], ["concept-region", "<"]];
const flowsBy = (join = ","): boolean => join !== ",";

/**
 * Set an anatomy as type, and say how it was set. `stage` is the room the camera
 * has to show it in; `kept` is a setting to keep to, whatever would suit it.
 */
export function setAsType(anatomy: Anatomy, box: Box, stage: { w: number; h: number }, kept?: Setting): Setting {
  const root = "anatomy";
  const nodes = new Map(anatomy.nodes.map(node => [String(node.id), node]));
  const regions = new Map(anatomy.regions.filter(region => !region.empty).map(region => [region.id, region]));
  // Every place something is written inside of: anatomy:part0:word is inside anatomy:part0.
  const inside = new Set<string>();
  for (const id of [...nodes.keys(), ...regions.keys()]) for (let at = id.lastIndexOf(":"); at > 0; at = id.lastIndexOf(":", at - 1)) inside.add(id.slice(0, at));
  const wordless = new Map<string, FactshiftRegion>();
  // Each phrase's own wrap, before a measure is tried on it.
  const wraps = new Map(anatomy.nodes.map(node => [node, node.wrap]));
  let measure = box.w;

  /** A node as a slip of the page: set in the page's own sizes, and measured. */
  const slipOf = (node: FactshiftSimulationNode, size: number): Piece => {
    node.set = size;
    node.r = Math.min(node.r ?? size, size * 1.6);
    const wrap = wraps.get(node);
    if (wrap) {
      const chars = Math.min(PHRASE, Math.max(12, Math.floor((measure - 2 * size) / (size * CHAR))));
      node.wrap = { chars, lines: wrap.lines + Math.ceil((PHRASE - chars) / 10) + 1 };
    }
    return { id: String(node.id), size, paper: paperFor(node), before: 0, after: 0, lead: [], holds: [] };
  };

  const pieceAt = (path: string, isTitle = false): Piece => {
    const alone = nodes.get(path);
    if (alone) {
      const piece = slipOf(alone, TEXT);
      piece.own = wordsHeight(piece.paper) > TEXT * 2.2 || alone.form === "binding" || alone.form === "entry" || undefined;
      return piece;
    }
    if (inside.has(`${path}:a`)) {
      const left = pieceAt(`${path}:a`, isTitle);
      let tail = left;
      while (tail.next) tail = tail.next;
      tail.next = pieceAt(`${path}:b`, isTitle);
      return left;
    }
    const word = nodes.get(`${path}:word`);
    const named = word && lookOf(word) !== "disc";
    const letters = charsOf(String(word?.caption ?? word?.name ?? ""), "title") + (word?.frame ? word.frame.length + 2 : 0);
    const size = isTitle && letters < 34 ? Math.max(TEXT + 3, Math.min(TITLE, Math.floor((measure - 40) / (letters * CHAR + 1.5)))) : TEXT;
    const piece: Piece = named ? slipOf(word, size) : { id: "", size: TEXT, paper: { w: 0, h: 0 }, before: 0, after: 0, lead: [], holds: [] };
    if (named) {
      for (const node of anatomy.nodes) {
        if (node.rides?.on !== piece.id) continue;
        node.set = size;
        const h = wordsHeight(piece.paper);
        node.r = h / 2;
        piece[node.rides.edge] += tabOf(h, String(node.name ?? ""), size).w;
      }
      const charge = nodes.get(`${path}:charge`);
      if (charge) piece.before += paperFor(charge).w + 10;
      const mode = nodes.get(`${path}:mode`);
      if (mode) piece.after += 2 * (mode.r ?? 0) + 48;
    }
    if (regions.has(`${path}:binding`)) piece.head = UNIT;
    // Its pairs, in the order the line writes them: they were stacked in it.
    const level = word?.y ?? 0;
    const pairs = SLOTS.flatMap(([slot, pair]) => {
      const region = regions.get(`${path}:${slot}`);
      return region ? [{ region, pair, slot }] : [];
    }).sort((a, b) => a.region.y - b.region.y);
    for (const { region, pair, slot } of pairs) {
      const child = slot === "items" ? "item" : "part";
      const paths: string[] = [];
      if (slot === "scene-region" || slot === "concept-region") paths.push(`${path}:${slot.slice(0, -7)}`);
      else if (region.fold?.folded) paths.push(`${path}:literal`);
      else for (let at = 0; nodes.has(`${path}:${child}${at}`) || inside.has(`${path}:${child}${at}`); at++) paths.push(`${path}:${child}${at}`);
      const group: Group = { id: region.id, pair, flows: flowsBy(region.join), parts: paths.map(each => pieceAt(each)), measure: keptRegion(region.id)?.width };
      piece[named && region.y < level ? "lead" : "holds"].push(group);
      // A list with no word of its own stands a stop in, and its marks hang there, and past the edge when there are many.
      if (!named) piece.before = Math.max(piece.before, roomBefore(region.title) - TAB);
      if (word && !named) wordless.set(region.id, region);
    }
    return piece;
  };

  const pieceFor = (across: number): Piece => {
    measure = across;
    return pieceAt(root, true);
  };
  const setting = kept ?? settingFor(pieceFor, box.w, stage);
  const page = typeset(pieceFor(setting.across), setting.across, setting.under);
  const dx = Math.round(box.x + (box.w - page.box.width) / 2 - page.box.x);
  const dy = Math.round(box.y - page.box.y);

  const stand = (node: FactshiftSimulationNode, x: number, y: number): void => {
    node.x = x;
    node.y = y;
    if (node.fx != null) {
      node.fx = x;
      node.fy = y;
    } else node.anchor = { x, y, strength: TO_EDGE, rise: TO_LINE };
  };
  page.at.forEach((spot, id) => {
    const node = nodes.get(id);
    if (node) stand(node, spot.x + dx, spot.y + dy);
  });
  page.boxes.forEach((at, id) => {
    const region = regions.get(id);
    if (region) Object.assign(region, { x: at.x + dx, y: at.y + dy, width: at.width, height: at.height, local: undefined });
  });
  // What stands by a word goes where it went: its marks, its charge, its mode read as an atom.
  for (const word of anatomy.nodes) {
    const id = String(word.id);
    if (!id.endsWith(":word") || !page.at.has(id)) continue;
    const path = id.slice(0, -5);
    const { x, y, paper: slip } = wordsOf(paperFor(word));
    const heart = { x: word.x! + x, y: word.y! + y };
    const worn = { before: 0, after: 0 };
    for (const node of anatomy.nodes.filter(each => each.rides?.on === id).sort((a, b) => a.rides!.index - b.rides!.index)) {
      const { edge } = node.rides!;
      const tab = paperFor(node);
      node.x = heart.x + tabSeat(edge, worn[edge], slip, tab);
      node.y = heart.y;
      worn[edge] += tab.w;
    }
    const charge = nodes.get(`${path}:charge`);
    if (charge) stand(charge, heart.x - slip.w / 2 - worn.before - paperFor(charge).w / 2 - 10, heart.y);
    const mode = nodes.get(`${path}:mode`);
    if (mode) {
      const r = mode.r ?? 0;
      stand(mode, heart.x + slip.w / 2 + worn.after + r + 24, heart.y);
      for (const [name, side] of [["mode-open", -1], ["mode-close", 1]] as const) {
        const brace = nodes.get(`${path}:${name}`);
        if (brace) stand(brace, mode.x! + side * (r + 12), mode.y!);
      }
    }
  }
  // A body with no name hangs its dot on its brace; braces read as particles stand where the pair would.
  wordless.forEach((region, id) => {
    const dot = nodes.get(`${id.slice(0, id.lastIndexOf(":"))}:word`);
    if (dot) stand(dot, region.x, region.y + region.height / 2);
  });
  for (const region of regions.values()) {
    const path = region.id.slice(0, region.id.lastIndexOf(":"));
    if (!region.id.endsWith(":definition")) continue;
    const middle = region.y + region.height / 2;
    const [open, close] = [nodes.get(`${path}:open`), nodes.get(`${path}:close`)];
    if (open) stand(open, region.x + 8, middle);
    if (close) stand(close, region.x + region.width - 8, middle);
  }

  // The outlines around more than one thing close on where those things are now.
  const boxOf = (node: FactshiftSimulationNode) => {
    const paper = paperFor(node);
    const sheet = sheetOf(paper);
    return { x: node.x! + sheet.x, y: node.y! - paper.h / 2, width: sheet.w, height: paper.h };
  };
  const wrapAround = (region: FactshiftRegion, pad: number, head = pad, takes: (id: string) => boolean): void => {
    const held = [
      ...anatomy.nodes.filter(node => takes(String(node.id)) && lookOf(node) !== "disc").map(boxOf),
      ...[...regions.values()].filter(each => each !== region && !each.outline && takes(each.id)),
    ];
    if (!held.length) return;
    const x = Math.min(...held.map(each => each.x)) - pad;
    const y = Math.min(...held.map(each => each.y)) - head;
    Object.assign(region, { x, y, width: Math.max(...held.map(each => each.x + each.width)) + pad - x, height: Math.max(...held.map(each => each.y + each.height)) + pad - y });
  };
  for (const region of regions.values()) {
    const at = region.id.lastIndexOf(":");
    const path = region.id.slice(0, at);
    const within = (name: string) => (id: string) => id === `${path}:${name}` || id.startsWith(`${path}:${name}:`);
    const isBody = (id: string) => within("definition")(id) || within("word")(id);
    if (region.id.endsWith(":expression")) wrapAround(region, 6, 6, isBody);
    else if (region.id.endsWith(":reading")) wrapAround(region, 12, 12, id => isBody(id) || within("scene-region")(id));
    else if (region.id.endsWith(":binding")) {
      // Its name is written in its corner (rects/region-rects.ts): the corner is where that puts it on the edge the
      // word it names is on, or a list's row, nearer that than the row before it.
      const word = nodes.get(`${path}:word`) ?? nodes.get(path);
      const list = regions.get(`${path}:items`);
      wrapAround(region, 8, word ? 13 : 19, id => id.startsWith(`${path}:`));
      if (!word?.set && !list) continue;
      const edge = (word?.set ? word.x! + sheetOf(paperFor(word)).x + (word.set * CLOSE) / 2 : list!.x - TAB + (TEXT * CLOSE) / 2) - CORNER;
      Object.assign(region, { x: edge, width: region.x + region.width - edge });
    }
  }

  // The places a line has not filled, and what it left unread, are under all of it.
  const foot = page.box.y + page.box.height + dy + UNIT / 2;
  const left = page.box.x + dx;
  let across = left;
  for (const region of anatomy.regions.filter(each => each.empty || each.id.endsWith(":rest"))) {
    if (region.id.endsWith(":rest")) Object.assign(region, { x: left, y: foot, width: Math.max(180, page.box.width) });
    else {
      Object.assign(region, { x: across, y: foot, width: 140, height: 48 });
      across += 152;
    }
  }

  // The order of parts is read along a row. Where a row ends, the next one says it.
  const line = (end: unknown): number | undefined => page.lines.get(String(end));
  anatomy.links = anatomy.links.filter(link => !/ \+ (?:follows|relays|accesses)$/.test(String(link.kind)) || line(link.source) === line(link.target));
  return setting;
}
