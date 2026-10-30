// A line of Spw laid out as it reads, top to bottom: the word at the center
// top, its [ ] mode drawn as a frame around it, its ( ) scene flowing in from
// the left beside the parts of its { } body, and its < > concept primed at the
// end (above the word when the line writes it first). A
// part that is itself an expression is laid out the same way, so a body inside
// a body reads as a frame inside a frame. Two lines joined by a mark (~ ^ & @),
// spaced or not, sit side by side, tied by the bond the mark names: so
// ecestudent@ece.120~?[transistors work.how] reads as a student situated in a
// course (@), holding open (~) a wonder (?) about how transistors work.
//
// Workbench relation: harmony. The slots are read the way spwashi.com's slot
// reader reads them (public/js/semantic/expression-query.js); the names are the
// workbench's: mode, definition, concept, scene, and @ as perspective.
import {
  getNodeCollection,
  replaceNodeCollection,
} from "../../simulation/nodes/nodes";
import { replaceLinkCollection } from "../../simulation/edges/management";
import { ensureSpwashiInterface } from "../../spwashi/interface";
import { NODE_MANAGER } from "../../simulation/nodes/nodes";
import { keptRegion } from "./region-overrides";
import type {
  FactshiftRegion,
  FactshiftSimulationLink,
  FactshiftSimulationNode,
} from "../../../ts/types/global";

export const ANATOMY_KIND = "anatomy";

const VALENCE = "bone|boon|bane|bonk|honk";
const LEADING_CHARGE = new RegExp(`^((?:${VALENCE})(?:\\.(?:${VALENCE}))*)(?:\\s+|(?=\\[))`);
// The joins' names, as the operator table has them (.spw/language/
// operator-namespace-alignment.spw; the workbench's names).
const BONDS: Record<string, string> = { "~": "potential", "^": "ascension", "&": "subject", "@": "perspective" };

export interface LineSlots {
  charge: string;
  scene: string;
  word: string;
  mode: string;
  body: string;
  concept: string;
  /** Slots written before the word, in order: <person>home, (atlas)home. */
  lead?: Array<"scene" | "concept">;
}

/** The closing index of the brace that opens at `start`, counting nested pairs of the same kind. */
function closeOf(text: string, start: number, open: string, close: string): number {
  let depth = 0;
  for (let i = start; i < text.length; i += 1) {
    if (text[i] === open) depth += 1;
    else if (text[i] === close && --depth === 0) return i;
  }
  return text.length;
}

/** One expression's slots, in reading order; a body may hold whole expressions. */
export function readLineSlots(line: string): LineSlots {
  let rest = line.trim();
  const slots: LineSlots = { charge: "", scene: "", word: "", mode: "", body: "", concept: "" };
  const charge = LEADING_CHARGE.exec(rest);
  if (charge) {
    slots.charge = charge[1];
    rest = rest.slice(charge[0].length);
  }
  const take = (open: string, close: string): string => {
    const end = closeOf(rest, 0, open, close);
    const inner = rest.slice(1, end);
    rest = rest.slice(end + 1);
    return inner.trim();
  };
  // A scene or a concept written before the word leads the reading
  // (<person>home: home, read as a person's); it is kept where it was written.
  const lead: Array<"scene" | "concept"> = [];
  for (;;) {
    if (rest.startsWith("(") && !slots.scene) {
      slots.scene = take("(", ")");
      lead.push("scene");
    } else if (rest.startsWith("<") && !slots.concept) {
      slots.concept = take("<", ">");
      lead.push("concept");
    } else break;
    rest = rest.trimStart();
  }
  if (lead.length) slots.lead = lead;
  const word = /^[^[{<(\s]*/.exec(rest)?.[0] ?? "";
  slots.word = word;
  rest = rest.slice(word.length);
  if (rest.startsWith("[")) slots.mode = take("[", "]");
  if (rest.startsWith("{")) slots.body = take("{", "}");
  if (rest.startsWith("(") && !slots.scene) slots.scene = take("(", ")");
  if (rest.startsWith("<") && !slots.concept) slots.concept = take("<", ">");
  return slots;
}

/** Split at a separator only where no brace is open. */
function splitTopLevel(text: string, separator: RegExp): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if ("[{(<".includes(ch)) depth += 1;
    else if ("]})>".includes(ch) && !(ch === ">" && text[i - 1] === "~")) depth -= 1;
    if (depth === 0) {
      const match = separator.exec(text.slice(i));
      if (match && match.index === 0) {
        parts.push(current);
        current = "";
        i += match[0].length - 1;
        continue;
      }
    }
    current += ch;
  }
  parts.push(current);
  return parts.map(part => part.trim()).filter(Boolean);
}

/** The parts of a definition: a sequence (;), a list (,), a movement (~>) or a tight body (.). */
export function partsOf(body: string): string[] {
  for (const separator of [/^;/, /^,/, /^~>/]) {
    const parts = splitTopLevel(body, separator);
    if (parts.length > 1) return parts;
  }
  const tight = splitTopLevel(body, /^\./);
  return tight.length > 1 ? tight : body ? [body] : [];
}

/** The separator a body's parts were written with: ; , ~> . or none. */
export function separatorOf(body: string): string {
  for (const [separator, mark] of [[/^;/, ";"], [/^,/, ","], [/^~>/, "~>"]] as const) {
    if (splitTopLevel(body, separator).length > 1) return mark;
  }
  return splitTopLevel(body, /^\./).length > 1 ? "." : "";
}

/** Parts in order (. ; ~>) or in common (,): the order of an ordinal body is meaning. */
export const isOrdinal = (separator: string): boolean => separator !== ",";

export function joinParts(parts: string[], separator: string): string {
  const mark = separator || ".";
  const glue = mark === "." ? "." : mark === "~>" ? " ~> " : `${mark} `;
  return parts.join(glue);
}

/** One expression's slots written back as a line, in reading order: what led the word still leads it. */
export function writeLineSlots(slots: LineSlots): string {
  const lead = slots.lead ?? [];
  const scene = slots.scene ? `(${slots.scene})` : "";
  const concept = slots.concept ? `<${slots.concept}>` : "";
  return [
    slots.charge ? `${slots.charge} ` : "",
    ...lead.map(slot => (slot === "scene" ? scene : concept)),
    slots.word,
    slots.mode ? `[${slots.mode}]` : "",
    slots.body ? `{${slots.body}}` : "",
    lead.includes("scene") ? "" : scene,
    lead.includes("concept") ? "" : concept,
  ].join("");
}

/**
 * Edit one place in a line, named by an anatomy node's id ("anatomy:part1:word"
 * is the word of the second part). The edit gets the target's role at its own
 * level (word, mode, scene, concept, charge, part<i>, or "" for the expression)
 * with that expression's slots and parts, and the line is written back.
 */
export function editLine(
  line: string,
  segments: string[],
  edit: (target: string, slots: LineSlots, parts: string[]) => void,
): string {
  const compound = compoundOf(line);
  if (compound && (segments[0] === "a" || segments[0] === "b")) {
    const [side, ...rest] = segments;
    const left = side === "a" ? editLine(compound.left, rest, edit) : compound.left;
    const right = side === "b" ? editLine(compound.right, rest, edit) : compound.right;
    const space = compound.spaced ? " " : "";
    return `${left}${space}${compound.mark}${space}${right}`;
  }
  const slots = readLineSlots(line);
  const separator = separatorOf(slots.body);
  const parts = partsOf(slots.body);
  const bodyBefore = slots.body;
  const head = segments[0] ?? "";
  const nested = /^part(\d+)$/.exec(head);
  if (nested && segments.length > 1) {
    const index = Number(nested[1]);
    parts[index] = editLine(parts[index], segments.slice(1), edit);
  } else {
    edit(head, slots, parts);
  }
  // An edit that wrote the body whole keeps it; one that changed its parts
  // has them joined back with the body's own separator.
  if (slots.body === bodyBefore) slots.body = joinParts(parts.filter(part => part !== ""), separator);
  return writeLineSlots(slots);
}

/** An anatomy node's place: the path segments after "anatomy". */
export const segmentsOf = (id: unknown): string[] => String(id ?? "").split(":").slice(1);

/**
 * Two lines joined by a mark (~ ^ & @), or null: the last mark outside every
 * brace and quote, so a chain groups to the left (a@b~c is (a@b)~c). Spaced
 * or not; a mark with nothing before it (a handle, @name) or ~> (an ordered
 * separator) joins nothing.
 */
export function compoundOf(line: string): { left: string; mark: string; right: string; spaced: boolean } | null {
  const closers: Record<string, string> = { "(": ")", "[": "]", "{": "}", "<": ">" };
  const open: string[] = [];
  let quote = "";
  let at = -1;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (quote) {
      if (char === quote) quote = "";
      continue;
    }
    if (char === '"' || char === "`") quote = char;
    else if (closers[char]) open.push(closers[char]);
    else if (open.length && char === open[open.length - 1]) open.pop();
    else if (!open.length && "~^&@".includes(char) && !(char === "~" && line[i + 1] === ">")) {
      if (line.slice(0, i).trim() && line.slice(i + 1).trim()) at = i;
    }
  }
  if (at < 0) return null;
  const spaced = line[at - 1] === " " || line[at + 1] === " ";
  return { left: line.slice(0, at).trim(), mark: line[at], right: line.slice(at + 1).trim(), spaced };
}

const isExpression = (text: string): boolean => /[[{<]/.test(text);

interface Box { x: number; y: number; w: number; h: number }

export interface Anatomy {
  nodes: FactshiftSimulationNode[];
  links: FactshiftSimulationLink[];
  regions: FactshiftRegion[];
  root: string;
  /** The word at a chain's far end (a@b~c: c's), where the next join ties on; a single line's is its root. */
  tail?: string;
}

/**
 * Each slot has a place on the page and a physics to match. An expression
 * reads top to bottom, its slots stacked in the order the line writes them,
 * the same at every depth (creator, 2026-10-29/30): context flows left to
 * right and from out to in, and the reading arrives at the concept it primes.
 *
 *   the word         where the reading begins, centered
 *   { } body         what it holds, under the word, where its parts settle in
 *                    a row or a ring
 *   ( )              what applies to the word with its body, as a whole: tied
 *                    to an outline of the two, not to the word. Its part of
 *                    speech is open (a scope where the word points to its
 *                    body, an argument given to it), so it carries no name.
 *   < >              the concept primed at the end of the reading, larger:
 *                    the way on, a node to enter (frame-page.ts). It refers
 *                    to the whole reading of its line, so it is tied to an
 *                    outline of everything else the line writes, not to the
 *                    word, and its region is not labeled. Written before the
 *                    word, it leads the reading instead (<person>home,
 *                    <book>home: the lens home is read through), above it.
 *
 * The regions keep their roles' names. The words a line is read in belong to
 * that line ("home with a practice of software of art, at the atlas, priming
 * the person concept"), so they do not title a region every line shares.
 *
 * Joined lines read left to right (a@b: a, the context regarding b, on the
 * left). A part that is an expression gets its own box inside its parent's
 * definition, flowing the same way, so nesting reads as regions within
 * regions. The outermost expression keeps the slots it lacks as empty regions
 * in their places, shown only when potentiated: while a part, the scene or
 * the concept is dragged, each slot it could fill appears, and a drop there
 * fills it (anatomy-drop.ts).
 */
const PLACES = {
  scene: { x: 0.25, y: 0, w: 0.5, h: 0.14, title: "( )", effects: { friction: 0.8, gravityStrength: 0.05 } },
  definition: { x: 0.08, y: 0, w: 0.84, h: 0.32, title: "{ } body", effects: { friction: 0.92, gravityStrength: 0.04 } },
  concept: { x: 0.2, y: 0, w: 0.6, h: 0.22, title: "", effects: { gravityStrength: 0.05 } },
} as const;
type Place = { x: number; y: number; w: number; h: number };
type Slot = keyof typeof PLACES;

// The bands a line stacks into, top to bottom, in the order it writes its
// slots: what it writes before the word, the word, the word's body, then
// what follows the body. Each band's height is a share of the box.
const WORD_BAND = 0.13;
const BAND_GAP = 0.035;
const BAND_TOP = 0.02;
// A line with no body keeps a narrow band for one, so a drag has somewhere
// to fill it without the line's other slots standing far from the word.
const EMPTY_BODY_BAND = 0.1;

/** Where the word's heart and each slot sit, as the line writes them. */
function stack(slots: LineSlots): { wordY: number; places: Record<Slot, Place> } {
  const lead = slots.lead ?? [];
  const order: Array<Slot | "word"> = [...lead, "word", "definition", ...(["scene", "concept"] as const).filter(slot => !lead.includes(slot))];
  const places = {} as Record<Slot, Place>;
  let wordY = 0;
  let y = BAND_TOP;
  for (const band of order) {
    const h = band === "word" ? WORD_BAND : band === "definition" && !slots.body ? EMPTY_BODY_BAND : PLACES[band].h;
    if (band === "word") wordY = y + h / 2;
    else places[band] = { ...PLACES[band], y, h };
    y += h + BAND_GAP;
  }
  return { wordY, places };
}

// The outline of a word with its body, which a ( ) applies to.
const OUTLINE_STROKE = "rgba(245, 222, 179, 0.22)";
const OUTLINE_PAD = 10;
// The concept a reading primes is larger than its parts: the way on.
const PRIMED_R = 30;
const NESTED_PRIMED_R = 20;

const REGION_FILL = "rgba(245, 222, 179, 0.04)";
const REGION_STROKE = "rgba(245, 222, 179, 0.35)";
// A slot the line has not filled: an outline only, and no physics.
const EMPTY_FILL = "rgba(245, 222, 179, 0.005)";
const EMPTY_STROKE = "rgba(245, 222, 179, 0.16)";

function place(box: Box, key: keyof typeof PLACES, id: string, extra = "", at: Place = PLACES[key]): FactshiftRegion {
  const { title, effects } = PLACES[key];
  // A container a hand moved or resized stays as it was left (region-overrides.ts).
  const kept = keptRegion(id);
  return {
    id,
    title: extra ? `${title} ${extra}` : title,
    x: kept?.x ?? box.x + box.w * at.x,
    y: kept?.y ?? box.y + box.h * at.y,
    width: kept?.width ?? box.w * at.w,
    height: kept?.height ?? box.h * at.h,
    fill: REGION_FILL,
    stroke: REGION_STROKE,
    effects: { ...effects },
  };
}

const centerOf = (region: FactshiftRegion) => ({ x: region.x + region.width / 2, y: region.y + region.height / 2 });

/**
 * A slot the line lacks, in its place: faint and with no physics. It is drawn
 * only while it is potentiated, a drag that could fill it under way
 * (region-rects.scss), and a drop there fills it (anatomy-drop.ts).
 */
const emptyPlace = (box: Box, key: keyof typeof PLACES, id: string, at?: Place): FactshiftRegion =>
  ({ ...place(box, key, id, "", at), fill: EMPTY_FILL, stroke: EMPTY_STROKE, effects: {}, empty: true });

/** One line's anatomy inside `box`; the outermost word is pinned at the box's heart. */
export function lineAnatomy(line: string, box: Box, path = "anatomy", depth = 0): Anatomy {
  const compound = compoundOf(line);
  if (compound) {
    const gap = box.w * 0.04;
    const half = (box.w - gap) / 2;
    const left = lineAnatomy(compound.left, { ...box, w: half }, `${path}:a`, depth);
    const right = lineAnatomy(compound.right, { ...box, x: box.x + half + gap, w: half }, `${path}:b`, depth);
    return {
      nodes: [...left.nodes, ...right.nodes],
      links: [
        ...left.links,
        ...right.links,
        // A chain ties each piece to the next: a —@— b —~— c.
        { source: left.tail ?? left.root, target: right.root, strength: 0.3, colorindex: 5, kind: `${ANATOMY_KIND} + bond`, bond: BONDS[compound.mark] ?? compound.mark },
      ],
      regions: [...left.regions, ...right.regions],
      root: left.root,
      tail: right.tail ?? right.root,
    };
  }

  const slots = readLineSlots(line);
  const kind = (role: string) => `${ANATOMY_KIND} + ${role}`;
  const wordId = `${path}:word`;
  // Where each slot sits follows the line: its slots stack in the order it
  // writes them, so a concept written first leads and one written last ends.
  const { wordY, places } = stack(slots);
  const geometry = (key: Slot): Place => places[key];
  const heart = { x: box.x + box.w / 2, y: box.y + box.h * wordY };
  const nodes: FactshiftSimulationNode[] = [{
    id: wordId,
    identity: wordId,
    name: slots.word || "·",
    kind: kind("word"),
    r: depth ? 24 : 34,
    charge: -260,
    colorindex: 4,
    frame: slots.mode,
    x: heart.x,
    y: heart.y,
    ...(depth ? { anchor: { ...heart, strength: 0.15 } } : { fx: heart.x, fy: heart.y }),
    text: { fontSize: depth ? 14 : 18 },
  }];
  const links: FactshiftSimulationLink[] = [];
  const regions: FactshiftRegion[] = [];
  const hold = (id: string, role: string, strength: number, colorindex: number) => {
    links.push({ source: wordId, target: id, strength, colorindex, kind: kind(role) });
  };

  const parts = partsOf(slots.body);
  if (parts.length) {
    // The { } region is what is tied to its word: one line from the word to
    // the region (edges.ts), and the parts sit in the region, held by their
    // slots, not tied to the word one by one.
    const region = { ...place(box, "definition", `${path}:definition`, "", geometry("definition")), heldBy: wordId };
    regions.push(region);
    const nested = parts.filter(isExpression);
    // Parts in common (a, b) sit evenly on a ring: n parts, an n-gon. Parts in
    // order (a.b.c) sit in a row, left to right, so their order shows and a
    // drag along the row reorders them.
    const ordinal = isOrdinal(separatorOf(slots.body));
    const ring = centerOf(region);
    const radius = Math.min(region.width, region.height) * 0.28;
    const plain = parts.filter(part => !isExpression(part));
    plain.forEach((part, index) => {
      const id = `${path}:part${parts.indexOf(part)}`;
      const angle = (2 * Math.PI * index) / Math.max(plain.length, 1) - Math.PI / 2;
      const at = nested.length ? { x: region.x + region.width * 0.15, y: region.y + region.height * (0.3 + 0.4 * index / Math.max(plain.length, 1)) }
        : ordinal ? { x: region.x + region.width * (index + 0.5) / plain.length, y: ring.y }
        : { x: ring.x + radius * Math.cos(angle), y: ring.y + radius * Math.sin(angle) };
      nodes.push({ id, identity: id, name: part, kind: kind("part"), r: 16, charge: -90, colorindex: 6, x: at.x, y: at.y, anchor: { ...at, strength: 0.12 } });
      // In order, each part is linked to the next. Dots read as object access
      // (a.b: b read on a); ; and ~> read as a sequence.
      const previous = plain[index - 1];
      if (ordinal && previous !== undefined) {
        const relation = separatorOf(slots.body) === "." ? "accesses" : "follows";
        links.push({ source: `${path}:part${parts.indexOf(previous)}`, target: id, strength: 0.02, colorindex: 6, kind: kind(relation) });
      }
    });
    // Each nested expression gets a column of the definition to be its own box.
    nested.forEach((part, index) => {
      const column = region.width * (plain.length ? 0.7 : 1) / nested.length;
      const inner = lineAnatomy(part, {
        x: region.x + region.width * (plain.length ? 0.3 : 0) + column * index,
        y: region.y + 18,
        w: column,
        h: region.height - 18,
      }, `${path}:part${parts.indexOf(part)}`, depth + 1);
      nodes.push(...inner.nodes);
      links.push(...inner.links);
      regions.push(...inner.regions);
    });
  }

  if (slots.concept) {
    const region = place(box, "concept", `${path}:concept-region`, "", geometry("concept"));
    regions.push(region);
    const id = `${path}:concept`;
    const at = centerOf(region);
    nodes.push({ id, identity: id, name: `<${slots.concept}>`, kind: kind("concept"), r: depth ? NESTED_PRIMED_R : PRIMED_R, charge: -160, colorindex: 8, x: at.x, y: at.y, anchor: { ...at, strength: 0.1 } });
    // Tied once the rest of the reading is laid out (below).
  }
  if (slots.scene) {
    const region = place(box, "scene", `${path}:scene-region`, "", geometry("scene"));
    regions.push(region);
    const id = `${path}:scene`;
    const at = centerOf(region);
    nodes.push({ id, identity: id, name: `(${slots.scene})`, kind: kind("scene"), r: 26, charge: -60, colorindex: 7, x: at.x, y: at.y, anchor: { ...at, strength: 0.1 } });
    // A ( ) applies to the word with its body, not to the word alone
    // (creator, 2026-10-30): it is tied to an outline of the two, and what
    // it is (a scope, an argument) is left to the line.
    const wordR = depth ? 24 : 34;
    const body = regions.find(each => each.id === `${path}:definition`);
    const left = Math.min(body?.x ?? Infinity, heart.x - wordR) - OUTLINE_PAD;
    const right = Math.max(body ? body.x + body.width : -Infinity, heart.x + wordR) + OUTLINE_PAD;
    const top = heart.y - wordR - OUTLINE_PAD;
    const bottom = (body ? body.y + body.height : heart.y + wordR + 22) + OUTLINE_PAD;
    regions.push({
      id: `${path}:expression`,
      title: "",
      x: left,
      y: top,
      width: right - left,
      height: bottom - top,
      fill: "none",
      stroke: OUTLINE_STROKE,
      effects: {},
      outline: true,
      heldBy: id,
      tie: "applies",
      tieName: slots.body ? `${slots.word}{…}` : slots.word,
    });
  }
  // A < > refers to the whole reading of its line (creator, 2026-10-30): it
  // is tied to an outline of the word, its body and its ( ), not to the word.
  if (slots.concept) {
    const wordR = depth ? 24 : 34;
    const read = regions.filter(each => each.id === `${path}:definition` || each.id === `${path}:scene-region`);
    const left = Math.min(heart.x - wordR, ...read.map(each => each.x)) - OUTLINE_PAD * 2;
    const right = Math.max(heart.x + wordR, ...read.map(each => each.x + each.width)) + OUTLINE_PAD * 2;
    const top = Math.min(heart.y - wordR, ...read.map(each => each.y)) - OUTLINE_PAD * 2;
    const bottom = Math.max(heart.y + wordR + 22, ...read.map(each => each.y + each.height)) + OUTLINE_PAD * 2;
    const reading = [
      slots.lead?.includes("scene") && slots.scene ? `(${slots.scene})` : "",
      slots.word,
      slots.body ? "{…}" : "",
      !slots.lead?.includes("scene") && slots.scene ? `(${slots.scene})` : "",
    ].join("");
    regions.push({
      id: `${path}:reading`,
      title: "",
      x: left,
      y: top,
      width: right - left,
      height: bottom - top,
      fill: "none",
      stroke: OUTLINE_STROKE,
      effects: {},
      outline: true,
      heldBy: `${path}:concept`,
      tie: "refers",
      tieName: reading,
    });
  }
  // The outermost expression's unfilled slots, in their places (a single
  // line's; a joined line's sides would crowd the page with outlines).
  if (path === "anatomy") {
    if (!parts.length) regions.push(emptyPlace(box, "definition", `${path}:definition`, geometry("definition")));
    if (!slots.concept) regions.push(emptyPlace(box, "concept", `${path}:concept-region`, geometry("concept")));
    if (!slots.scene) regions.push(emptyPlace(box, "scene", `${path}:scene-region`, geometry("scene")));
  }
  if (slots.charge) {
    const id = `${path}:charge`;
    nodes.push({ id, identity: id, name: slots.charge, kind: kind("charge"), r: 12, charge: -80, colorindex: 11, x: heart.x - 50, y: heart.y + 40, anchor: { x: heart.x - 60, y: heart.y + 30, strength: 0.15 } });
    hold(id, "charges", 0.5, 11);
  }
  return { nodes, links, regions, root: wordId };
}

/** Words that recur in one concept echo each other: a faint link, and one colour. */
export function resonate(nodes: FactshiftSimulationNode[]): FactshiftSimulationLink[] {
  const byName = new Map<string, FactshiftSimulationNode[]>();
  for (const node of nodes) {
    const name = String(node.name ?? "").toLowerCase();
    if (!/^[\w-]+$/.test(name)) continue;
    if (!byName.has(name)) byName.set(name, []);
    byName.get(name)!.push(node);
  }
  const links: FactshiftSimulationLink[] = [];
  for (const echoes of byName.values()) {
    if (echoes.length < 2) continue;
    echoes.forEach((node, index) => {
      node.colorindex = 9;
      node.kind = `${node.kind} + resonant`;
      if (index) links.push({ source: echoes[index - 1].id!, target: node.id!, strength: 0.03, colorindex: 9, kind: `${ANATOMY_KIND} + resonance` });
    });
  }
  return links;
}

const isAnatomy = (kind: unknown): boolean => String(kind ?? "").split(" + ").includes(ANATOMY_KIND);

// A line takes a column of the canvas, not all of it, so more than one
// concept fits beside it; on a phone the column is the canvas's width.
const LINE_MAX_W = 620;
const LINE_MAX_H = 640;

/** Replace whatever line was on the canvas with this one; other nodes and regions stay. */
export function projectLineAnatomy(line: string): number {
  const spwashi = ensureSpwashiInterface();
  const width = spwashi.parameters.width ?? window.innerWidth;
  const height = spwashi.parameters.height ?? window.innerHeight;
  const w = Math.min(width * 0.92, LINE_MAX_W);
  const h = Math.min(height * 0.84, LINE_MAX_H);
  const anatomy = lineAnatomy(line, { x: (width - w) / 2, y: height * 0.08, w, h });
  const echoes = resonate(anatomy.nodes);
  // A node that is still there after an edit keeps where it was. It is
  // matched by its role and name: part ids are positions (part0, part1), and
  // an edit that moves a part shifts them, so an id would hand one word
  // another's place.
  const placeOf = (node: FactshiftSimulationNode) => `${String(node.kind ?? "").replace(/ \+ resonant$/, "")}|${node.name ?? ""}`;
  const previous = new Map(getNodeCollection().filter(node => isAnatomy(node.kind)).map(node => [placeOf(node), node]));
  const retainedNodes = getNodeCollection().filter(node => !isAnatomy(node.kind));
  for (const node of anatomy.nodes) {
    const before = previous.get(placeOf(node));
    if (before && node.fx == null && typeof before.x === "number") {
      node.x = before.x;
      node.y = before.y;
    }
    // A node a hand placed stays placed.
    if (before?.placed && before.fx != null && before.fy != null) {
      node.placed = true;
      node.fx = before.fx;
      node.fy = before.fy;
    }
    // A node a hand resized (a pinch, the ring, a reflex) keeps its size.
    if (before && typeof before.r === "number" && before.r !== node.r) {
      node.r = before.r;
      node.mass = undefined;
    }
  }
  const projected = anatomy.nodes.map((node, index) => NODE_MANAGER.processNode(node, retainedNodes.length + index));
  replaceNodeCollection([...retainedNodes, ...projected]);
  replaceLinkCollection([...spwashi.links.filter(link => !isAnatomy(link.kind)), ...anatomy.links, ...echoes]);
  spwashi.regions = [...(spwashi.regions ?? []).filter(region => !region.id.startsWith("anatomy")), ...anatomy.regions];
  return projected.length;
}
