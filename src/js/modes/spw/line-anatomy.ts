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
// Workbench relation: harmony. The slots are read by the workbench's slot
// reader (line-slots.ts, seed's line/); the names are the workbench's: mode,
// definition, concept, scene, and @ as perspective.
import { applyPins, carryAcrossEdit, resonateNodes } from "./identity-pins";
import { readingLine, shadeLine } from "./physics-shaders";
import { isRuleLine } from "../../../ts/simulation/physics-shader";
import { treeRedrawn } from "./tree-place";
import {
  getNodeCollection,
  replaceNodeCollection,
} from "../../simulation/nodes/nodes";
import { replaceLinkCollection } from "../../simulation/edges/management";
import { ensureSpwashiInterface } from "../../spwashi/interface";
import { NODE_MANAGER } from "../../simulation/nodes/nodes";
import { keptRegion } from "./region-overrides";
import { isFolded, isParticled } from "./brace-folds";
import { sceneLeans } from "./brace-posture";
import { summarize } from "./line-summary";
import { localMarkOf } from "../../../ts/simulation/local-forces";
import { RELATIONS, RELATION_COLORINDEX } from "../../simulation/edges/relations";
import { layoutMode, layoutScale, paletteMode, particlesOn, referencesWord } from "./reading";
import {
  DEFAULT_LINE_LAYOUT,
  stageBoxForLine,
  type ExpressionShape,
} from "../../../ts/simulation/layout-profile";
import {
  bodyRegionColors,
  bondColorIndex,
  chargeColorIndex,
  partColorIndex,
  sideMarkColorIndex,
  valueColorIndex,
  wordColorIndex,
} from "../../../ts/simulation/expression-palette";
import { linkNodeReferences } from "../../../ts/simulation/references";
import { compoundOf, isOrdinal, partsOf, readLineSlots, separatorOf, splitMarks, type LineSlots } from "./line-slots";
import { captionOf, formOf, isBlockForm, isAccessPath, isContour, isMarksOnly, itemCaption, sentenceOf, type Form, type FormKind } from "./line-forms";
import { titleLines, type Wrap } from "../../simulation/nodes/attr/title-lines";
import { NESTED_WORD_TITLE, PART_TITLE, WORD_TITLE, paperFor } from "../../simulation/nodes/attr/paper";
import { lookOf as drawnAs, ringSeats, roomBefore, tabOf, tabSeat, type Paper } from "../../../ts/simulation/view/slip";
import { liftOf, wordsHeight, wordsOf, type Picture } from "../../../ts/simulation/view/picture";
import { wornIn } from "../../simulation/nodes/data/pictures";
import { weigh } from "../../../ts/simulation/view/weight";
import { setAsType } from "./line-typeset";
import type { Setting } from "../../../ts/simulation/view/typeset";
import { SLOT_TITLE, roomForSceneTitle, slotWrap } from "./slot-titles";
import { clip } from "../../util/fit-text";
import type {
  FactshiftRegion,
  FactshiftSimulationLink,
  FactshiftSimulationNode,
} from "../../../ts/types/global";
import { shownSlots, trailingMarksOf } from "./line-slots";
import { actingMarks, readLine } from "./open-forms.ts";

export const ANATOMY_KIND = "anatomy";

// The line's slots come from the workbench's slot reader (line-slots.ts);
// callers that reach them through this module keep their imports.
export {
  compoundOf,
  editLine,
  isOrdinal,
  joinParts,
  partsOf,
  readLineSlots,
  readsWhole,
  segmentsOf,
  separatorOf,
  writeLineSlots,
} from "./line-slots";
export type { LineSlots } from "./line-slots";

// A part laid out in its own box: a nested expression, a set, or a name bound to one (line-forms.ts).
const isExpression = (text: string): boolean => isBlockForm(text);

interface Box { x: number; y: number; w: number; h: number }

export interface Anatomy {
  nodes: FactshiftSimulationNode[];
  links: FactshiftSimulationLink[];
  regions: FactshiftRegion[];
  /** Where a tie to it lands; empty for a list with nothing in it. */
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
  scene: { x: 0.25, w: 0.5, title: "( )", effects: { friction: 0.8, gravityStrength: 0.05 } },
  // Titled by its word, with no braces: the material says it holds (region-rects.ts).
  definition: { x: 0.08, w: 0.84, title: "body", effects: { friction: 0.92, gravityStrength: 0.04 } },
  concept: { x: 0.2, w: 0.6, title: "", effects: { gravityStrength: 0.05 } },
} as const;
/** A slot's place: x and w are shares of the line's width; y and h are canvas pixels below its top. */
type Place = { x: number; y: number; w: number; h: number };
type Slot = keyof typeof PLACES;

// A line is measured in canvas pixels, the units of the nodes it holds and of
// a container a hand kept (region-overrides.ts), so a band is as tall as what
// it holds at any depth: a nested body no longer sits on its own word's title.
// A word, a part and a slot are slips of paper, measured by nodes/attr/paper.ts
// as they are drawn; the radii are the roles' (TOOLS.md, "Node radii"), a
// node's weight in the field and the least its slip is tall. A title's
// character is a monospace 0.6em, and the link floor forces.ts's LINK_GAP.
const WORD_R = 34;
const NESTED_WORD_R = 24;
const PART_R = 16;
const SCENE_R = 26;
// The concept a reading primes is larger than its parts: the way on.
const PRIMED_R = 30;
const NESTED_PRIMED_R = 20;
const CHAR = 0.6;
// The clear table between two slips side by side.
const SLIP_GAP = 16;
const LONG = 18;
const LINK_GAP = 24;
// Room inside a region: under its title (so "{ } body" never sits on a part),
// and at its sides and foot.
const TITLE_ROOM = 22;
const PAD = 10;
// Between bands: room for a word's tie to its body (edges.ts) and for the
// outlines a ( ) and a < > are tied to, which stand off what they wrap. A
// nested line keeps only the tie's room, so a body of bodies fits a phone.
// A body wide enough for its braces, one slip and its tab.
const LEAST_BODY = 104;
const BAND_GAP = 24;
const NESTED_BAND_GAP = 24;
// A line with no body keeps a narrow band for one, so a drag has somewhere
// to fill it without the line's other slots standing far from the word.
const EMPTY_BODY = 56;
// A ring reads as a ring, not a cluster, however few its parts.
const RING_MIN_R = 52;
// A path rises this much a step.
const PATH_STEP = 28;
// A nested expression's box: no narrower than this beside a neighbor (else
// it takes its own row), and no wider than that (a box that only holds a word
// and a part does not span a desktop column).
const NESTED_MIN_W = 150;
const NESTED_MAX_W = 280;
// Where a ( ) stands when a < > is between it and its word (lineAnatomy).
const SCENE_LEANING = { x: 0.54, w: 0.42 };
// Two joined lines share the width, this share apart.
const JOIN_GAP = 0.04;
// How firmly a word is held to its seat along its line, and to the line itself
// (anchors.ts). The layout has already made room for every slip, so nothing
// pushes on it but its own marks, its body's law, and what a hand carries past.
const SEAT_HOLD = 0.2;
const ROW_HOLD = 0.55;
const seatAt = ({ x, y }: { x: number; y: number }) => ({ x, y, strength: SEAT_HOLD, rise: ROW_HOLD });
// A title's next line sits this many ems below the last (text.ts).
const LINE_H = 1.2;
// A part's title wraps as text does (title-lines.ts): a plain part at a
// title's width over two lines; a sentence, a field, a tag or a dated entry
// wider and longer, under a small dot, since it is read more than placed.
const PLAIN_WRAP: Wrap = { chars: 18, lines: 2 };
const TEXT_WRAP: Wrap = { chars: 24, lines: 3 };
const ENTRY_WRAP: Wrap = { chars: 24, lines: 4 };
// The widest a long sentence or entry is wrapped, however wide its body.
const LONG_TEXT_CHARS = 36;
// A line taller than its box first says less of each sentence (a line less
// of each wrapped title), and only then draws shorter; a selected node still
// shows its title whole (text.ts), so nothing is lost, only folded.
let terse = false;
const wrapOf = (wrap: Wrap): Wrap => (terse ? { chars: wrap.chars, lines: Math.max(1, wrap.lines - 1) } : wrap);
/** The least of its height a line is drawn in. Any closer and its rows touch: past this the camera stands back. */
const LEAST_SHARE = 0.92;
const TEXT_R = 9;
// A statement that is not a line, held alone (a sentence, a number, a
// reference): a dot with its words under it, wider than a part's.
const VALUE_R = 14;
const NESTED_VALUE_R = 10;
const VALUE_WRAP: Wrap = { chars: 30, lines: 4 };
const VALUE_TITLE = 15;
// A word that is marks only (?, ~, #) is an operator: titled by its mode as
// one label (~[scene]), or by the sentence its mode writes (?["Does the ring
// read?"]) over three lines; nested, a smaller dot, since the mode, not the
// mark, is what it names.
const SENTENCE_WRAP: Wrap = { chars: 28, lines: 3 };
/** An operator's title wraps at the width its line has: a joined side is narrow, the stage is not. */
const captionWrap = (width: number, depth: number): Wrap => {
  const size = depth ? NESTED_WORD_TITLE : WORD_TITLE;
  return { ...SENTENCE_WRAP, chars: Math.max(10, Math.min(SENTENCE_WRAP.chars, Math.floor((width * 0.9) / (size * CHAR)))) };
};
const NESTED_OPERATOR_R = 16;
// A body written with no word ({a, b}, loops = {…}) hangs from a small dot,
// not an empty word: there is nothing to name, only what it holds.
const WORDLESS_R = 8;
// A binding's name sits above its value, in this much room.
const BIND_ROOM = 20;

const titleWidth = (name: string, size: number): number => Math.min(name.length, LONG) * size * CHAR;
// A scene's ( ) and a concept's < > stand this far above and below the slip
// they hold, and this far to either side, where the pair itself is drawn.
const SLOT_PAD = 9;
const SLOT_SIDE = 26;
// The pictures the words of the line being laid out wear, by place (nodes/data/pictures.ts).
let pictures: ReadonlyMap<string, Picture> = new Map();
const wornAt = (id: string): { image?: Picture } => {
  const image = pictures.get(id);
  return image ? { image: { ...image } } : {};
};
/** A word's own height either side of the line it is read on, and how far its middle is over that line: a print stands over its caption. */
const levelOf = (paper: Paper) => {
  const lift = liftOf(paper);
  return { lift, above: paper.h / 2 + lift, below: paper.h / 2 - lift };
};
const slotBand = (paper: Paper): number => paper.h + 2 * SLOT_PAD;
const slotSeat = (region: FactshiftRegion) => ({ x: region.x + region.width / 2, y: region.y + region.height / 2 });
/** A scene's or a concept's band across, on a line this wide (slot-titles.ts wraps its title to it). */
const slotAcross = (slot: "scene" | "concept", width: number, leans = false): number =>
  width * (slot === "concept" ? PLACES.concept.w : leans ? SCENE_LEANING.w : PLACES.scene.w);
/** A scene's or a concept's title as it wraps on a line this wide, and the slip it takes. */
function slotTitle(slot: "scene" | "concept", text: string, across: number, r: number, path: string): { wrap: Wrap; paper: Paper } {
  const wrap = slotWrap(slot, across);
  return { wrap, paper: paperFor({ kind: `${ANATOMY_KIND} + ${slot}`, name: text, wrap, r, text: { fontSize: SLOT_TITLE }, ...wornAt(`${path}:${slot}`) }) };
}
/** A ( ) or a < > closes on its slip, so the pair reads as the line writes it. One a hand sized keeps that size. */
function closeOn(region: FactshiftRegion, paper: Paper): FactshiftRegion {
  if (keptRegion(region.id)) return region;
  const width = Math.min(region.width, paper.w + 2 * SLOT_SIDE);
  return { ...region, x: region.x + (region.width - width) / 2, width };
}

// Active layout metrics, derived per projection in `projectLineAnatomy` from
// viewport dimensions, pointer coarseness, user layout mode, and expression shape.
let activeLayout = DEFAULT_LINE_LAYOUT;

function readSafeInsets(): { safeTop: number; safeBottom: number; safeLeft: number; safeRight: number } {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return { safeTop: 0, safeBottom: 0, safeLeft: 0, safeRight: 0 };
  }
  const style = window.getComputedStyle(document.documentElement);
  const px = (prop: string) => {
    const val = Number.parseFloat(style.getPropertyValue(prop));
    return Number.isFinite(val) ? Math.max(0, val) : 0;
  };
  return {
    safeTop: px("--safe-top"),
    safeBottom: px("--safe-bottom"),
    safeLeft: px("--safe-left"),
    safeRight: px("--safe-right"),
  };
}

function countCompoundSides(line: string, limit = 8): number {
  const compound = compoundOf(line);
  if (!compound || limit <= 1) return 1;
  return countCompoundSides(compound.left, limit - 1) + countCompoundSides(compound.right, limit - 1);
}

function expressionShapeOf(line: string): ExpressionShape {
  const form = formOf(line);
  if (form.kind === "binding") {
    return { ...expressionShapeOf(form.value), isBinding: true };
  }
  if (form.kind === "set" || form.kind === "path") {
    return {
      isCompound: false,
      compoundSides: 1,
      partCount: form.items.length,
      hasNested: form.items.some(isExpression),
      hasScene: false,
      hasConcept: false,
      hasMode: false,
      isBinding: false,
      isPath: form.kind === "path",
      isOrdinal: form.kind === "path" && form.join !== ",",
      isList: true,
    };
  }
  const compound = compoundOf(line);
  if (compound) {
    const left = expressionShapeOf(compound.left);
    const right = expressionShapeOf(compound.right);
    return {
      isCompound: true,
      compoundSides: countCompoundSides(line),
      partCount: Math.max(left.partCount, right.partCount),
      hasNested: left.hasNested || right.hasNested,
      hasScene: left.hasScene || right.hasScene,
      hasConcept: left.hasConcept || right.hasConcept,
      hasMode: left.hasMode || right.hasMode,
      isBinding: left.isBinding || right.isBinding,
      isPath: left.isPath || right.isPath,
      isOrdinal: left.isOrdinal || right.isOrdinal,
      isList: left.isList || right.isList,
    };
  }
  const slots = readLineSlots(line);
  const parts = partsOf(slots.body);
  const sep = separatorOf(slots.body);
  return {
    isCompound: false,
    compoundSides: 1,
    partCount: parts.length,
    hasNested: parts.some(isExpression),
    hasScene: Boolean(slots.scene),
    hasConcept: Boolean(slots.concept),
    hasMode: Boolean(slots.mode),
    isBinding: false,
    isPath: sep.includes("~>"),
    isOrdinal: isOrdinal(sep),
    isList: false,
  };
}

/**
 * How far a word reaches from its heart: the slip it is written on, its [ ]
 * mode beside it on the same paper, and past the slip's ends the tabs its
 * marks are, on the side the line writes them. A body with neither a word nor
 * a mode hangs from a dot.
 */
function wordReach(path: string, depth: number, word: string, mode: string, caption = "", width = Infinity, trailing: string[] = []) {
  const r = !word ? WORDLESS_R : depth ? (isMarksOnly(word) ? NESTED_OPERATOR_R : activeLayout.nestedWordR) : activeLayout.wordR;
  if ((!word || word === "·") && !mode) return { r, lift: 0, above: r, below: r, half: r, slip: { w: 2 * r, h: 2 * r }, size: 2 * r };
  const sides = splitMarks(word);
  const said = caption ? { caption, wrap: captionWrap(width, depth) } : { frame: mode };
  const slip = paperFor({ kind: `${ANATOMY_KIND} + word`, name: sides.name || word || "·", r, text: { fontSize: depth ? NESTED_WORD_TITLE : WORD_TITLE }, ...said, ...wornAt(`${path}:word`) });
  const size = depth ? NESTED_WORD_TITLE : WORD_TITLE;
  const room = (marks: string[]) => marks.reduce((sum, mark) => sum + tabOf(wordsHeight(slip), mark, size).w, 0);
  const tabs = sides.name ? Math.max(room(sides.before), room([...sides.after, ...trailing])) : caption ? room([...word]) : 0;
  // On a print the marks stand by the caption, inside what the picture takes while there is room.
  return { r, ...levelOf(slip), half: Math.max(slip.w / 2, wordsOf(slip).paper.w / 2 + tabs), slip, size };
}

/** What an operator word's slip says beside its tab: its mode as one label (~[scene]), its sentence (?["Does it read?"]), or "" for a word. */
function sentenceCaption(slots: LineSlots): string {
  if (!isMarksOnly(slots.word) || !slots.mode) return "";
  return sentenceOf(slots.mode) || `[${slots.mode}]`;
}

/**
 * How a part draws (line-forms.ts): a line or a phrase is a part like any
 * other, its title wrapped over two lines; a sentence, a field, a tag or a
 * dated entry is a small dot under its words, its caption the words without
 * their quotes (a field's name over its value, an entry's stamp first).
 */
interface Look {
  r: number;
  wrap: Wrap;
  form?: FormKind;
  caption?: string;
  /** Read more than placed (a field, an entry, tags, a sentence longer than a title). */
  text: boolean;
  /** Its cell's width, and how far its slip reaches above and below its seat. */
  w: number;
  above: number;
  below: number;
  /** How far over the line it is read on its middle stands: 0 but for a print. */
  lift: number;
  print: boolean;
}

function lookOf(part: string, inner: number, id: string): Look {
  const form = formOf(part);
  // A phrase is a part written in plain words; it keeps its words as written.
  const plain = form.kind === "line" || (form.kind === "prose" && !form.quoted);
  const caption = plain ? undefined : captionOf(part, form);
  const said = caption ?? part;
  const text = form.kind === "binding" || form.kind === "entry" || form.kind === "tags" || (form.kind === "prose" && form.quoted && said.length > PLAIN_WRAP.chars);
  // A body narrower than a title (a nested body beside another) wraps its
  // parts' phrases narrower, a line longer, so they stay inside it; a single
  // word cannot wrap, and is better whole past the edge than cut. A single
  // word longer than a title takes the room its body has, up to its whole
  // length, and is cut (title-lines.ts) only where the body has less.
  const base = form.kind === "entry" ? ENTRY_WRAP : text ? TEXT_WRAP : PLAIN_WRAP;
  const fits = Math.max(8, Math.floor((inner - 12) / (PART_TITLE * CHAR)));
  const oneWord = !/\s/.test(said) && said.length > base.chars && fits > base.chars;
  // A sentence, a field or a dated entry longer than its wrap says takes the
  // room its body has, a line longer, before it is cut: what a seed asks
  // (revisit: "which single loop…") is read whole, not guessed at.
  const cut = (each: Wrap): boolean => titleLines(said, each).join(" ") !== titleLines(said, each, true).join(" ");
  const widened = text && fits > base.chars && cut(base) ? { chars: Math.min(fits, LONG_TEXT_CHARS), lines: base.lines + 1 } : null;
  const wrap = wrapOf(oneWord ? { ...base, chars: Math.min(said.length, fits) } : fits < base.chars && /\s/.test(said) ? { chars: fits, lines: base.lines + 1 } : widened ?? base);
  const r = text ? TEXT_R : activeLayout.partR;
  const drawn = { form: plain ? undefined : form.kind, caption, wrap, r };
  const paper = paperFor({ kind: `${ANATOMY_KIND} + part`, name: part, ...drawn, text: { fontSize: PART_TITLE }, ...wornAt(id) });
  return { ...drawn, text, w: paper.w + SLIP_GAP, ...levelOf(paper), print: Boolean(paper.print) };
}

/** Where a body's parts sit, in pixels from its region's top left: a plain part's seat, a nested part's box. */
interface BodyPlan {
  h: number;
  /** Content-fitted width (<= available region width), including room for { } brace shoulders. */
  w: number;
  seats: Array<{ index: number; x: number; y: number }>;
  blocks: Array<{ index: number; x: number; y: number; w: number; h: number }>;
  looks: Look[];
}

/** Parts in rows across `inner`, as text wraps: each row holds as many as fit, in written order. */
function wrap(indexes: number[], widths: number[], inner: number): number[][] {
  const rows: number[][] = [];
  let row: number[] = [];
  let used = 0;
  for (const index of indexes) {
    if (row.length && used + widths[index] > inner) {
      rows.push(row);
      row = [];
      used = 0;
    }
    row.push(index);
    used += widths[index];
  }
  if (row.length) rows.push(row);
  return rows;
}

/**
 * A body's figure, by its join (TOOLS.md, "Operators and joins, told apart"),
 * measured for a region `width` wide. Every figure seats its parts in the
 * order they are written, starting at the upper left as a line of text does.
 */
function bodyPlan(parts: string[], separator: string, width: number, depth: number, path: string, listed = false): BodyPlan {
  // A list with nothing in it yet (#[ ][reg=list]) is its pair, and the room between.
  if (!parts.length) return { h: EMPTY_BODY, w: Math.min(width, LEAST_BODY), seats: [], blocks: [], looks: [] };
  const partR = activeLayout.partR;
  const inner = Math.max(width - 2 * PAD, 2 * partR);
  const looks = parts.map((part, index) => lookOf(part, inner, `${path}:${listed ? "item" : "part"}${index}`));
  const widths = looks.map(look => look.w);
  const widest = Math.max(...widths);
  const n = parts.length;
  const all = parts.map((_, index) => index);
  // A row is as tall as its tallest slip and a little table, and its slips sit level at their middles.
  const rise = (indexes: number[]) => Math.max(partR, ...indexes.map(index => looks[index].above));
  const rowH = (indexes: number[]) => rise(indexes) + Math.max(0, ...indexes.map(index => looks[index].below)) + 8;
  const top = TITLE_ROOM + rise(all);
  const cell = rowH(all);
  // Below the lowest seat: its slip, and room for the charge of the parts and
  // the word above to push it down a little without reaching the body's edge.
  const seats: BodyPlan["seats"] = [];
  const blocks: BodyPlan["blocks"] = [];
  const lowest = () => Math.max(...seats.map(seat => seat.y + looks[seat.index].below)) + TITLE_ROOM;
  // Rows of as many as fit, each part given its own width, and each row on the body's middle.
  const seatRows = (cells: number[]): void => {
    let y = TITLE_ROOM;
    for (const row of wrap(all, cells, inner)) {
      let x = width / 2 - row.reduce((sum, index) => sum + cells[index], 0) / 2;
      for (const index of row) {
        seats.push({ index, x: x + cells[index] / 2, y: y + rise(row) });
        x += cells[index];
      }
      y += rowH(row) + PAD / 2;
    }
  };
  // Tighten the body container around its actual contents with room for the
  // left `{` and right `}` brace shoulders, so `test{boon}` renders as a crisp
  // centered brace enclosure instead of a 500px-wide empty tray.
  const finish = (h: number): BodyPlan => {
    const xs = [
      ...seats.flatMap(seat => [seat.x - looks[seat.index].w / 2, seat.x + looks[seat.index].w / 2]),
      ...blocks.flatMap(block => [block.x, block.x + block.w]),
    ];
    const minX = xs.length ? Math.min(...xs) : 0;
    const maxX = xs.length ? Math.max(...xs) : 0;
    const spanW = Math.max(0, maxX - minX);
    const w = Math.min(width, Math.max(LEAST_BODY, Math.ceil(spanW + 2 * PAD + 44)));
    const shiftX = xs.length ? w / 2 - (minX + maxX) / 2 : 0;
    return {
      h,
      w,
      seats: seats.map(seat => ({ ...seat, x: seat.x + shiftX })),
      blocks: blocks.map(block => ({ ...block, x: block.x + shiftX })),
      looks,
    };
  };

  // Nested order (PLAN 7a): a body that holds an expression reads as text
  // does, left to right and then down, in written order. A plain part is a
  // word and a nested expression an inline box; a row wraps when the next
  // would pass the body's edge, so a part never jumps past the box written
  // before it. Boxes written together share a row while each keeps
  // NESTED_MIN_W, else each takes the row's width. A plain part sits level
  // with the nested words beside it, so a row reads as one line.
  if (parts.some(isExpression)) {
    const box = all.map(index => {
      if (!isExpression(parts[index])) return 0;
      let run = 1;
      for (let at = index - 1; at >= 0 && isExpression(parts[at]); at--) run++;
      for (let at = index + 1; at < n && isExpression(parts[at]); at++) run++;
      const shared = (inner - (run - 1) * PAD) / run;
      const given = Math.min(activeLayout.nestedMaxW, shared >= activeLayout.nestedMinW ? shared : inner);
      const at = `${path}:part${index}`;
      return Math.min(inner, Math.max(given, picturedWidth(parts[index], inner, depth + 1, at), leastWidth(parts[index], inner, depth + 1, at)) + leadOf(parts[index]));
    });
    const plans = all.map(index => (box[index] ? planOf(parts[index], box[index], depth + 1, `${path}:part${index}`) : null));
    const room = all.map(index => (box[index] ? box[index] + PAD : widths[index]));
    let y = TITLE_ROOM;
    for (const row of wrap(all, room, inner)) {
      const plain = row.filter(index => !plans[index]);
      const level = Math.max(rise(plain), ...row.map(index => plans[index]?.wordY ?? 0));
      const tall = Math.max(level + Math.max(partR, ...plain.map(index => looks[index].below)), ...row.map(index => plans[index] ? level - plans[index].wordY + plans[index].height : 0));
      let x = PAD + (inner - row.reduce((sum, index) => sum + room[index], 0) + (box[row.at(-1)!] ? PAD : 0)) / 2;
      for (const index of row) {
        const plan = plans[index];
        if (plan) blocks.push({ index, x, y: y + level - plan.wordY, w: box[index], h: plan.height });
        else seats.push({ index, x: x + widths[index] / 2, y: y + level });
        x += room[index];
      }
      y += tall + PAD;
    }
    return finish(y + PAD / 2);
  }

  // Statements (PLAN 7d): a body that is half or more text (a record's
  // fields, sentences, dated entries) reads down as a page does, in written
  // order: rows of as many as fit its width, each row as tall as its longest
  // title, and a stream of entries in one column, its own timeline.
  if (n > 1 && looks.filter(look => look.text).length * 2 >= n) {
    const cols = looks.every(look => look.form === "entry") ? 1 : Math.max(1, Math.min(n, Math.floor(inner / widest)));
    const colW = inner / cols;
    let y = TITLE_ROOM;
    for (let start = 0; start < n; start += cols) {
      const row = all.slice(start, start + cols);
      row.forEach((index, column) => seats.push({ index, x: PAD + colW * (column + 0.5), y: y + rise(row) }));
      y += rowH(row) + PAD / 2;
    }
    return finish(lowest());
  }

  if (separator === ".") {
    // One name (a.b.c): a tight chain, each part one title's width from the
    // next and never closer than the link floor, so the anchors and the
    // accesses links agree and nothing drifts. A name wider than its body
    // breaks at its dots onto the next row, as a long address wraps.
    // A body too narrow for two (a map's cell) keeps the name on one row and
    // lets it spill: a column of one would read as a list, not a name.
    const cells = widths.map(each => Math.max(each, 2 * partR + LINK_GAP));
    const narrowest = [...cells].sort((a, b) => a - b);
    const rows = n > 1 && narrowest[0] + narrowest[1] > inner ? [all] : wrap(all, cells, inner);
    rows.forEach((row, line) => {
      let x = width / 2 - row.reduce((sum, index) => sum + cells[index], 0) / 2;
      for (const index of row) {
        seats.push({ index, x: x + cells[index] / 2, y: top + line * cell });
        x += cells[index];
      }
    });
    return finish(lowest());
  }
  if (separator.includes("~>") || separator === "->") {
    // A path (a ~> b) or a flow (x -> y) rises from the lower left, one step a
    // part. Where two steps would stand over each other, a step is a row high.
    const along = n > 1 ? (inner - widest) / (n - 1) : 0;
    const climb = n > 1 && along < widest ? Math.max(activeLayout.pathStep, cell) : activeLayout.pathStep;
    all.forEach(index => seats.push({
      index,
      x: n > 1 ? PAD + widest / 2 + along * index : width / 2,
      y: top + (n - 1 - index) * climb,
    }));
    return finish(lowest());
  }
  if (isOrdinal(separator)) {
    // In order (a; b): one row cut into equal slots, while each slot holds
    // its title and the link floor (a tighter row splays: its parts' charges
    // push its ends past the body). Past that, rows on the same grid. Where
    // one part is too wide for a grid of two, each row holds as many as fit,
    // as text wraps. A drop takes the seat nearest it (anatomy-drop.ts).
    const slot = Math.max(widest, 2 * partR + LINK_GAP);
    const perRow = Math.floor(inner / slot);
    if (width / n >= slot) all.forEach(index => seats.push({ index, x: (width * (index + 0.5)) / n, y: top }));
    else if (perRow > 1) all.forEach(index => seats.push({ index, x: PAD + (inner * ((index % perRow) + 0.5)) / perRow, y: top + Math.floor(index / perRow) * cell }));
    else seatRows(widths.map(each => Math.max(each + LINK_GAP - SLIP_GAP, 2 * partR + LINK_GAP)));
    return finish(lowest());
  }
  // In common (a, b): an oval read clockwise from its upper left, so two parts
  // are a row and the first written is first read (view/slip.ts, ringSeats).
  if (n === 1) {
    seats.push({ index: 0, x: width / 2, y: top });
    return finish(lowest());
  }
  // With a picture among them they stand in rows, their words level, as prints on a wall do.
  const ring = looks.some(look => look.print) ? null : ringSeats(n, widest, cell + 4, inner);
  if (ring) {
    const lift = top - Math.min(...ring.map(seat => seat.y));
    ring.forEach((seat, index) => seats.push({ index, x: width / 2 + seat.x, y: seat.y + lift }));
    return finish(lowest());
  }
  // Too narrow for a ring, or a wall of prints: rows, as text wraps.
  seatRows(widths);
  return finish(lowest());
}

// A body folded to its braces as written (brace-folds.ts): one small dot
// under the literal, wrapped as a sentence is, where the body's first row sits.
const LITERAL_WRAP: Wrap = { chars: 28, lines: 4 };
function foldPlan(literal: string, width: number): BodyPlan {
  const inner = Math.max(width - 2 * PAD, 2 * PART_R);
  const chars = Math.max(8, Math.min(LITERAL_WRAP.chars, Math.floor((inner - 12) / (PART_TITLE * CHAR))));
  const wrap = wrapOf({ ...LITERAL_WRAP, chars });
  const paper = paperFor({ kind: `${ANATOMY_KIND} + literal`, name: literal, caption: literal, form: "literal", wrap, r: TEXT_R, text: { fontSize: PART_TITLE } });
  const look: Look = { r: TEXT_R, wrap, caption: literal, text: true, w: paper.w + SLIP_GAP, ...levelOf(paper), print: false };
  return { h: paper.h, w: paper.w, seats: [{ index: 0, x: paper.w / 2, y: paper.h / 2 }], blocks: [], looks: [look] };
}

// A pair of braces read as particles (reading.ts, particles.ts): the opener
// and its closer, each a small dot wearing its glyph, holding the charge of
// what sits between them, + and −. Each is seated firmly in height, level
// with what it holds, and across only by its partner and its contents
// (particles.ts). A thin dotted line between a body's braces says they are
// one pair, passing behind its members' dots. Where the pair closes on words
// set on the line (a mode's word, a folded literal), it is drawn without
// one: no line strikes a word.
const PARTICLE_R = 7;
const NESTED_PARTICLE_R = 5;
const PARTICLE_SIZE = 20;
const NESTED_PARTICLE_SIZE = 16;
const PARTICLE_SEAT = 0.5;
/** A title offset that sets a glyph on its dot's center, not under it (text.ts: below the circle by a gap and the ascent). */
const onCenter = (r: number, size: number): number => size * 0.35 - (r + 4 + size * 0.8);
function bracePair(
  glyphs: [string, string],
  ids: [string, string],
  at: [{ x: number; y: number }, { x: number; y: number }],
  q: number,
  depth: number,
  kind: (role: string) => string,
): { nodes: FactshiftSimulationNode[]; link: FactshiftSimulationLink } {
  const r = depth ? NESTED_PARTICLE_R : PARTICLE_R;
  const size = depth ? NESTED_PARTICLE_SIZE : PARTICLE_SIZE;
  const nodes = ([0, 1] as const).map((side): FactshiftSimulationNode => ({
    id: ids[side],
    identity: ids[side],
    name: glyphs[side],
    form: "particle",
    kind: kind("particle"),
    r,
    charge: -30,
    // Canonical Spw brace asymmetry: opening = objective/accumulate (teal 3), closing = subjective/discharge (amber 4).
    colorindex: side === 0 ? 3 : 4,
    x: at[side].x,
    y: at[side].y,
    anchor: { ...at[side], strength: PARTICLE_SEAT },
    // The glyph is wider than its dot; a brace stops where its glyph meets what it holds.
    collisionRadius: r + size * 0.3,
    particle: { pair: ids[1 - side], q: side ? -q : q, depth },
    text: { fontSize: size, fy: onCenter(r, size) },
  }));
  return { nodes, link: { source: ids[0], target: ids[1], strength: 0, colorindex: RELATION_COLORINDEX.pairs, kind: kind("pairs") } };
}

/**
 * The bands in the order the line writes its slots: beans<food>(kitchen){stew}
 * stacks the word, then its concept, its scene and its body. The [ ] mode is
 * drawn around the word, not as a band. A slot the line lacks keeps a band
 * where it is most often written: a body under the word, then the rest.
 */
function bandsOf(slots: LineSlots): Array<Slot | "word"> {
  const lead = slots.lead ?? [];
  const written = (slots.order ?? [])
    .map(key => (key === "body" ? "definition" : key))
    .filter((key): key is Slot | "word" => key !== "mode");
  const bands: Array<Slot | "word"> = written.includes("word")
    ? written
    : [...written.slice(0, lead.length), "word", ...written.slice(lead.length)];
  if (!bands.includes("definition")) bands.splice(bands.indexOf("word") + 1, 0, "definition");
  for (const slot of ["scene", "concept"] as const) if (!bands.includes(slot)) bands.push(slot);
  return bands;
}

interface LinePlan {
  /** The word's heart, in pixels below the line's top. */
  wordY: number;
  height: number;
  /** Down to the last slot the line writes: the empty places after it may hang past a short box. */
  written: number;
}

interface SlotsPlan extends LinePlan {
  parts: string[];
  body: BodyPlan | null;
  /** The body is drawn as written, one literal in place of its parts (brace-folds.ts). */
  folded: boolean;
  reach: ReturnType<typeof wordReach>;
  spans: Partial<Record<Slot, { y: number; h: number }>>;
}

/**
 * Where the word's heart and each slot sit, as the line writes them, each
 * band as tall as what it holds. Only the outermost line keeps room for the
 * slots it lacks (its empty places, below); a nested or joined one is as tall
 * as what it writes. A body a hand resized keeps that height, so what follows
 * it makes room instead of lying under it (PLAN 7b).
 */
function planSlots(slots: LineSlots, width: number, depth: number, path: string): SlotsPlan {
  const parts = partsOf(slots.body);
  const outer = path === "anatomy";
  const kept = keptRegion(`${path}:definition`);
  const across = kept?.width ?? width * activeLayout.definitionW;
  const folded = parts.length > 0 && isFolded(path, slots.word);
  // Read as particles, the braces stand beside the literal, so it is written
  // without them. A literal longer than its node can say is its fractal
  // summary at that width (line-summary.ts), not a cut.
  const paired = path.startsWith("anatomy") && isParticled(path, slots.word);
  // Only a folded body is said as its literal, so only then is its summary read.
  const literalOf = (): string => (paired ? slots.body : summarize(`{${slots.body}}`, LITERAL_WRAP.chars * LITERAL_WRAP.lines - 6));
  const body = !parts.length ? null : folded ? foldPlan(literalOf(), across) : bodyPlan(parts, separatorOf(slots.body), across, depth, path);
  // No word and no body is an empty line: its "·" keeps a word's size, a target for the first drop.
  // Read as particles, a mode is an atom beside its word, not written on the word's slip (lineAnatomy).
  const caption = sentenceCaption(slots);
  const apart = particlesOn() && path.startsWith("anatomy") && !caption;
  const reach = wordReach(path, depth, slots.word || (parts.length ? "" : "·"), slots.mode && !apart ? slots.mode : "", caption, width, [...trailingMarksOf(slots)]);
  const leans = Boolean(slots.concept) && sceneLeans(bandsOf(slots));
  const heights: Record<Slot, number> = {
    definition: kept?.height ?? body?.h ?? EMPTY_BODY,
    scene: slotBand(slotTitle("scene", `(${slots.scene || "scene"})`, slotAcross("scene", width, leans), activeLayout.sceneR, path).paper),
    concept: slotBand(slotTitle("concept", `<${slots.concept || "concept"}>`, slotAcross("concept", width), depth ? activeLayout.nestedPrimedR : activeLayout.primedR, path).paper),
  };
  const has: Record<Slot, boolean> = { definition: parts.length > 0, scene: Boolean(slots.scene), concept: Boolean(slots.concept) };
  const spans: SlotsPlan["spans"] = {};
  let wordY = 0;
  let y = 0;
  let written = 0;
  for (const band of bandsOf(slots)) {
    if (band !== "word" && !has[band] && !outer) continue;
    if (y) y += depth ? activeLayout.nestedBandGap : activeLayout.bandGap;
    if (band === "word") {
      wordY = y + reach.above;
      y += reach.above + reach.below;
    } else {
      spans[band] = { y, h: heights[band] };
      y += heights[band];
    }
    if (band === "word" || has[band]) written = y;
  }
  return { parts, body, reach, spans, wordY, height: y, written, folded };
}

type Binding = Extract<Form, { kind: "binding" }>;
type List = Extract<Form, { kind: "set" | "path" }>;

/** A statement held alone as one node (a sentence, a number, a reference, an entry, tags): not a line, a binding or a list. */
const isValueForm = (form: Form): boolean => !["line", "binding", "set", "path", "header"].includes(form.kind);

/** A value's words, on a slip of their own. */
function valuePlan(text: string, form: Form, depth: number, path: string): LinePlan & { r: number; size: number; lift: number } {
  const r = depth ? NESTED_VALUE_R : VALUE_R;
  const size = depth ? PART_TITLE : VALUE_TITLE;
  const paper = paperFor({ kind: `${ANATOMY_KIND} + word`, name: text.trim(), caption: captionOf(text, form), form: form.kind, wrap: VALUE_WRAP, r, text: { fontSize: size }, ...wornAt(`${path}:word`) });
  const { above, lift } = levelOf(paper);
  const wordY = above + 4;
  const height = paper.h + 12;
  return { wordY, height, written: height, r, size, lift };
}

/** How wide a nested expression needs to be for the pictures in its body to stand side by side, as far as `most`; 0 when it holds none. */
function picturedWidth(line: string, most: number, depth: number, path: string): number {
  if (![...pictures.keys()].some(id => id.startsWith(`${path}:part`)) || formOf(line).kind !== "line" || compoundOf(line)) return 0;
  const body = planSlots(shownSlots(readLineSlots(line)), most, depth, path).body;
  return body ? Math.min(most, Math.ceil(body.w / activeLayout.definitionW)) : 0;
}

/**
 * The least width a nested line is whole in, as far as `most`: its own word with
 * its mode and its marks, or the widest thing it holds, as narrow as that will
 * wrap. Joined lines can stand one over the other, so they need only the wider.
 */
function leastWidth(line: string, most: number, depth: number, path: string): number {
  const form = formOf(line);
  if (form.kind === "binding") return leastWidth(form.value, most, depth, path);
  const isList = form.kind === "set" || form.kind === "path";
  if (form.kind !== "line" && !isList) return 0;
  const compound = isList ? null : compoundOf(line);
  if (compound) return Math.max(leastWidth(compound.left, most, depth, `${path}:a`), leastWidth(compound.right, most, depth, `${path}:b`));
  const slots = isList ? null : shownSlots(readLineSlots(line));
  const said = slots ? sentenceCaption(slots) : "";
  const named = slots ? wordReach(path, depth, slots.word, said ? "" : slots.mode ?? "", said, activeLayout.nestedMinW).half * 2 + PAD : 0;
  const held = (isList ? form.items : partsOf(slots?.body ?? "")).map((part, index) => {
    const at = `${path}:${isList ? "item" : "part"}${index}`;
    return isExpression(part) ? leastWidth(part, most, depth + 1, at) : lookOf(part, activeLayout.nestedMinW * activeLayout.definitionW - 2 * PAD, at).w;
  });
  const body = held.length ? (Math.max(...held) + 2 * PAD) / activeLayout.definitionW + leadOf(line) : 0;
  return Math.min(most, Math.ceil(Math.max(named, body)));
}

/** Whether two joined lines stand one over the other: on a narrow stage, and wherever their words have no room side by side. */
const isStacked = (line: string, width: number, depth: number, path: string): boolean =>
  (activeLayout.stackCompound && depth === 0) || leastWidth(line, width, depth, path) > (width * (1 - activeLayout.compoundGapX)) / 2;

const listTitle = (form: List): string =>
  form.kind === "set" ? `${form.marks}[ ]${form.register ? ` ${form.register}` : ""}` : isAccessPath(form) ? ". access" : form.join === "." ? ". crawl" : form.join === "->" ? "-> flow" : form.join === "," ? ", pair" : form.join === ";" ? "; seq" : "~> path";
/** How wide a list's region may be: a body's share of what its box leaves beside the marks before it. */
const listRoom = (form: List, width: number): number => (width - roomBefore(listTitle(form))) * activeLayout.definitionW;
/** The room a part's marks take before its bracket when it is a list, or a name bound to one. */
function leadOf(line: string): number {
  const form = formOf(line);
  return form.kind === "binding" ? leadOf(form.value) : form.kind === "set" ? roomBefore(listTitle(form)) : 0;
}

/** A set's or a path's region of items, laid out as a body's parts are; its first row is level with a row's plain parts. */
function listPlan(form: List, width: number, depth: number, path: string): LinePlan & { body: BodyPlan } {
  const kept = keptRegion(`${path}:items`);
  const sep = form.kind === "set" ? "," : (form.join ?? "~>");
  const body = bodyPlan(form.items, sep, kept?.width ?? listRoom(form, width), depth, path, true);
  const height = kept?.height ?? body.h;
  return { wordY: TITLE_ROOM + activeLayout.partR, height, written: height, body };
}

/** A line's height and its word's heart for a box `width` wide; joined lines sit with their words level. */
function planOf(line: string, width: number, depth: number, path: string): LinePlan {
  const form = formOf(line);
  if (form.kind === "binding") {
    const value = planOf(form.value, width, depth, path);
    return { wordY: BIND_ROOM + value.wordY, height: BIND_ROOM + value.height + PAD, written: BIND_ROOM + value.written + PAD };
  }
  if (form.kind === "set" || form.kind === "path") return listPlan(form, width, depth, path);
  if (isValueForm(form)) return valuePlan(line, form, depth, path);
  const compound = compoundOf(line);
  if (!compound) return planSlots(shownSlots(readLineSlots(line)), width, depth, path);
  if (isStacked(line, width, depth, path)) {
    const left = planOf(compound.left, width, depth, `${path}:a`);
    const right = planOf(compound.right, width, depth, `${path}:b`);
    const gapY = activeLayout.compoundGapY;
    return {
      wordY: left.wordY,
      height: left.height + gapY + right.height,
      written: left.written + gapY + right.written,
    };
  }
  const half = (width * (1 - activeLayout.compoundGapX)) / 2;
  const left = planOf(compound.left, half, depth, `${path}:a`);
  const right = planOf(compound.right, half, depth, `${path}:b`);
  const wordY = Math.max(left.wordY, right.wordY);
  const below = (key: "height" | "written") => wordY + Math.max(left[key] - left.wordY, right[key] - right.wordY);
  return { wordY, height: below("height"), written: below("written") };
}

/** The document map can grow vertically instead of squeezing the line into a viewport. */
export function expressionHeight(line: string, width: number, depth: number, path: string): number {
  const plan = planOf(line, width, depth, path);
  return Math.max(plan.height, plan.written);
}

// Outlines and region tones, keyed by role and backed by Spw CSS tokens.
const OUTLINE_STROKE = "var(--spw-outline-stroke, rgba(245, 222, 179, 0.28))";
const EXPRESSION_STROKE = "var(--spw-tone-scene, #a3bdd6)";
const READING_STROKE = "var(--spw-tone-concept, #c2d27f)";
const BINDING_STROKE = "var(--spw-tone-body, #d8c195)";
const UNREAD_STROKE = "var(--spw-tone-mark, #f29a7e)";
const UNREAD_FILL = "color-mix(in oklab, var(--spw-tone-mark, #f29a7e) 8%, transparent)";
const OUTLINE_PAD = 10;

const REGION_FILL = "rgba(245, 222, 179, 0.04)";
const REGION_STROKE = "rgba(245, 222, 179, 0.35)";
// A slot the line has not filled: an outline only, and no physics.
const EMPTY_FILL = "rgba(245, 222, 179, 0.005)";
const EMPTY_STROKE = "rgba(245, 222, 179, 0.16)";

function place(box: Box, key: keyof typeof PLACES, id: string, extra = "", at: Place): FactshiftRegion {
  const { title, effects } = PLACES[key];
  // A container a hand moved or resized stays as it was left (region-overrides.ts).
  const kept = keptRegion(id);
  return {
    id,
    title: extra ? `${title} ${extra}` : title,
    x: kept?.x ?? box.x + box.w * at.x,
    y: kept?.y ?? box.y + at.y,
    width: kept?.width ?? box.w * at.w,
    height: kept?.height ?? at.h,
    fill: REGION_FILL,
    stroke: REGION_STROKE,
    effects: { ...effects },
  };
}

/**
 * A slot the line lacks, in its place: faint and with no physics. It is drawn
 * only while it is potentiated, a drag that could fill it under way
 * (region-rects.scss), and a drop there fills it (anatomy-drop.ts).
 */
const emptyPlace = (box: Box, key: keyof typeof PLACES, id: string, at: Place): FactshiftRegion =>
  ({ ...place(box, key, id, "", at), fill: EMPTY_FILL, stroke: EMPTY_STROKE, effects: {}, empty: true });

/**
 * Where a body's content sits when its region is shorter than its plan: the
 * room under the region's title is kept, so the first row never rides up
 * into "{ } body", and what is below it shrinks together.
 */
function bodySqueeze(regionH: number, planH: number) {
  const factor = planH > regionH ? Math.max(0, (regionH - TITLE_ROOM) / Math.max(1, planH - TITLE_ROOM)) : 1;
  const y = (at: number): number => (at <= TITLE_ROOM ? at : TITLE_ROOM + (at - TITLE_ROOM) * factor);
  return { factor, y };
}

/** How far a node draws around its heart: its slip or its tab, or its dot with the title under it. */
function drawnReach(node: FactshiftSimulationNode) {
  if (drawnAs(node) !== "disc") {
    const paper = paperFor(node);
    return { half: paper.w / 2, above: paper.h / 2, below: paper.h / 2 };
  }
  const r = node.r ?? PART_R;
  const size = node.text?.fontSize ?? PART_TITLE;
  const lines = titleLines(String(node.caption ?? node.name ?? ""), node.wrap);
  const widest = Math.max(0, ...lines.map(line => line.length));
  return {
    half: Math.max(r, (widest * size * CHAR) / 2),
    above: r,
    below: r + 4 + size + (lines.length - 1) * size * LINE_H,
  };
}

/** The box an anatomy draws in: its nodes with their titles, and its regions that are drawn. */
function extentOf(anatomy: Anatomy) {
  const boxes = [
    ...anatomy.nodes.map(node => {
      const reach = drawnReach(node);
      const x = node.x ?? 0;
      const y = node.y ?? 0;
      return { left: x - reach.half, right: x + reach.half, top: y - reach.above, bottom: y + reach.below };
    }),
    ...anatomy.regions.filter(region => !region.empty).map(region => ({ left: region.x - roomBefore(region.title), right: region.x + region.width, top: region.y, bottom: region.y + region.height })),
  ];
  return {
    left: Math.min(...boxes.map(each => each.left)),
    right: Math.max(...boxes.map(each => each.right)),
    top: Math.min(...boxes.map(each => each.top)),
    bottom: Math.max(...boxes.map(each => each.bottom)),
  };
}

/**
 * A name bound to a value (steps = path{…}, ~#expect: `…`, @broader:
 * ~"./control.spw"): the value laid out as its own form, inside an outline
 * titled with the name, so the file's name for a thing and the thing as read
 * are both on the page. The value keeps the place it would have alone (its
 * word is the reading's word), and an edit reaches it there; the name stays
 * as written (line-slots.ts editLine).
 */
function bindingAnatomy(form: Binding, box: Box, path: string, depth: number, offset = 0): Anatomy {
  const inner = lineAnatomy(form.value, { ...box, y: box.y + BIND_ROOM, h: Math.max(0, box.h - BIND_ROOM) }, path, depth, offset + form.head.length);
  const drawn = extentOf(inner);
  const title = `${form.marks}${form.name} ${form.op}`;
  const left = Math.max(box.x, drawn.left - OUTLINE_PAD);
  const right = Math.min(box.x + box.w, drawn.right + OUTLINE_PAD);
  inner.regions.push({
    id: `${path}:binding`,
    title,
    x: left,
    y: box.y,
    width: Math.max(right - left, titleWidth(title, SLOT_TITLE) + 16),
    height: drawn.bottom + OUTLINE_PAD - box.y,
    fill: "none",
    stroke: BINDING_STROKE,
    effects: {},
    outline: true,
  });
  return inner;
}

/**
 * A set (#[`a`, `b`][reg=set], $%[ring.reads, neither]) or a path written
 * at the top of a statement (home ~> topics): one region of its items,
 * titled by its marks and register, laid out as a body's parts are: a ring
 * of words, a page of sentences, a path rising. It has no word of its own;
 * its first item is where a tie to it lands. The items are items, not parts:
 * a drop among them is physics only, and an edit to one is made as text
 * (line-slots.ts).
 */
function listAnatomy(form: List, rawLine: string, box: Box, path: string, depth: number, offset = 0): Anatomy {
  const plan = listPlan(form, box.w, depth, path);
  const kind = (role: string) => `${ANATOMY_KIND} + ${role}`;
  const nodes: FactshiftSimulationNode[] = [];
  const links: FactshiftSimulationLink[] = [];
  const regions: FactshiftRegion[] = [];
  const crawl = form.kind === "path" && form.join === ".";
  // Read left to right, spwashi[29].count is count inside spwashi[29] (line-forms.ts).
  const access = isAccessPath(form);
  const flow = form.kind === "path" && form.join === "->";
  const title = listTitle(form);
  const itemSpans: Array<{ start: number; end: number }> = [];
  let cursor = form.kind === "set" ? Math.max(0, rawLine.indexOf("[") + 1) : 0;
  for (const item of form.items) {
    const start = rawLine.indexOf(item, cursor);
    if (start >= 0) {
      itemSpans.push({ start: offset + start, end: offset + start + item.length });
      cursor = start + item.length;
    } else {
      itemSpans.push({ start: offset, end: offset + item.length });
    }
  }
  const baseRegion = place(box, "definition", `${path}:items`, "", { x: activeLayout.definitionX, w: activeLayout.definitionW, y: 0, h: Math.min(plan.height, Math.max(plan.height / 2, box.h)) });
  const keptList = keptRegion(`${path}:items`);
  const listW = keptList?.width ?? Math.min(listRoom(form, box.w), Math.max(LEAST_BODY, plan.body.w));
  const region: FactshiftRegion = {
    ...baseRegion,
    x: keptList?.x ?? box.x + (box.w + roomBefore(title) - listW) / 2,
    width: listW,
    title,
    join: form.kind === "set" ? "," : form.join,
  };
  const palette = paletteMode();
  regions.push(region);
  const squeeze = bodySqueeze(region.height, plan.body.h);
  const lower = Math.max(0, (region.height - plan.body.h) / 2);
  const shiftX = Math.max(0, (region.width - plan.body.w) / 2);
  const ids: string[] = [];
  for (const seat of plan.body.seats) {
    const item = form.items[seat.index];
    const look = plan.body.looks[seat.index];
    const id = `${path}:item${seat.index}`;
    const at = { x: region.x + shiftX + seat.x, y: region.y + lower + squeeze.y(seat.y) - look.lift };
    nodes.push({ id, identity: id, name: item, ...wornAt(id), caption: itemCaption(item), form: look.form ?? "item", wrap: look.wrap, kind: kind("part"), r: look.r, charge: -8, colorindex: partColorIndex(item, look.form, palette), x: at.x, y: at.y, span: itemSpans[seat.index], anchor: seatAt(at) });
    ids[seat.index] = id;
  }
  for (const block of plan.body.blocks) {
    const inner = lineAnatomy(form.items[block.index], { x: region.x + shiftX + block.x, y: region.y + lower + squeeze.y(block.y), w: block.w, h: block.h * squeeze.factor }, `${path}:item${block.index}`, depth + 1, itemSpans[block.index]?.start ?? offset);
    nodes.push(...inner.nodes);
    links.push(...inner.links);
    regions.push(...inner.regions);
    ids[block.index] = inner.root;
  }
  // A path's items relay forward (~>, or -> drawn between what it connects),
  // and a crawl's chain tightly (.), distinct from a semicolon sequence. An
  // access's link says each step is read inside the one before.
  if (form.kind === "path") {
    const rel = crawl ? "accesses" : "relays";
    const said = access ? { within: "access" } : flow ? { arrow: "->" } : {};
    ids.forEach((id, index) => {
      if (index && id && ids[index - 1]) links.push({ source: ids[index - 1], target: id, strength: RELATIONS[rel].strength, colorindex: RELATION_COLORINDEX[rel], kind: kind(rel), ...said });
    });
  }
  return { nodes, links, regions, root: ids.find(Boolean) ?? "" };
}

/**
 * A statement that is one thing (a sentence, a number, a reference to
 * another file, a dated entry, a file's tags): one dot, its words under it,
 * unquoted and wrapped. It is the reading's word, so it sits where a word
 * would, and a rename rewrites it whole.
 */
function valueAnatomy(text: string, form: Form, box: Box, path: string, depth: number, offset = 0): Anatomy {
  const plan = valuePlan(text, form, depth, path);
  const id = `${path}:word`;
  const trimmed = text.trim();
  const start = offset + Math.max(0, text.indexOf(trimmed));
  const heart = { x: box.x + box.w / 2, y: box.y + plan.wordY - plan.lift };
  const node: FactshiftSimulationNode = {
    id,
    identity: id,
    name: trimmed,
    caption: captionOf(text, form),
    form: form.kind,
    wrap: VALUE_WRAP,
    kind: `${ANATOMY_KIND} + word`,
    r: plan.r,
    charge: -18,
    colorindex: valueColorIndex(trimmed, form.kind, paletteMode()),
    x: heart.x,
    y: heart.y,
    span: { start, end: start + trimmed.length },
    ...(depth ? { anchor: seatAt(heart) } : { fx: heart.x, fy: heart.y }),
    text: { fontSize: plan.size },
    ...wornAt(id),
  };
  return { nodes: [node], links: [], regions: [], root: id };
}

/** One line's anatomy inside `box`, from its top; the outermost word is pinned at its heart. */
export function lineAnatomy(line: string, box: Box, path = "anatomy", depth = 0, offset = 0): Anatomy {
  // The outermost call decides whether the line says less of each sentence.
  if (!depth && !terse && planOf(line, box.w, depth, path).written > box.h) {
    terse = true;
    try {
      const least = path === ANATOMY_KIND ? planOf(line, box.w, depth, path).written * LEAST_SHARE : 0;
      return lineAnatomy(line, { ...box, h: Math.max(box.h, least) }, path, depth, offset);
    } finally {
      terse = false;
    }
  }
  // A statement that is not a line has its own handler (line-forms.ts).
  const form = formOf(line);
  if (form.kind === "binding") return bindingAnatomy(form, box, path, depth, offset);
  if (form.kind === "set" || form.kind === "path") return listAnatomy(form, line, box, path, depth, offset);
  if (isValueForm(form)) return valueAnatomy(line, form, box, path, depth, offset);
  const compound = compoundOf(line);
  if (compound) {
    const palette = paletteMode();
    const bondColor = bondColorIndex(compound.bond, palette);
    // Two joined lines are tied where one leaves off and the other begins, if there is anything in both.
    const bond = (left: Anatomy, right: Anatomy): FactshiftSimulationLink[] => {
      const [source, target] = [left.tail || left.root, right.root];
      return source && target ? [{ source, target, strength: 0.3, colorindex: bondColor, kind: `${ANATOMY_KIND} + bond`, bond: compound.bond }] : [];
    };
    if (isStacked(line, box.w, depth, path)) {
      // Joined clauses flow top to bottom, so each keeps the full width instead of being crushed side by side.
      const leftPlan = planOf(compound.left, box.w, depth, `${path}:a`);
      const rightPlan = planOf(compound.right, box.w, depth, `${path}:b`);
      const gapY = activeLayout.compoundGapY;
      const total = leftPlan.written + gapY + rightPlan.written;
      const scale = total > box.h && total > 0 ? Math.max(0.55, (box.h - gapY) / (leftPlan.written + rightPlan.written)) : 1;
      const leftH = leftPlan.written * scale;
      const rightH = Math.max(0, box.h - leftH - gapY);
      const left = lineAnatomy(compound.left, { ...box, h: leftH }, `${path}:a`, depth, offset + compound.leftStart);
      const right = lineAnatomy(compound.right, { ...box, y: box.y + leftH + gapY, h: rightH }, `${path}:b`, depth, offset + compound.rightStart);
      return {
        nodes: [...left.nodes, ...right.nodes],
        links: [
          ...left.links,
          ...right.links,
          ...bond(left, right),
        ],
        regions: [...left.regions, ...right.regions],
        root: left.root,
        tail: right.tail ?? right.root,
      };
    }
    const gap = box.w * activeLayout.compoundGapX;
    const half = (box.w - gap) / 2;
    // Joined words sit level, so the bond between them reads straight across
    // even when one side has a frame or writes a slot before its word.
    const plans = [planOf(compound.left, half, depth, `${path}:a`), planOf(compound.right, half, depth, `${path}:b`)];
    const level = Math.max(...plans.map(plan => plan.wordY));
    const lowered = (index: number) => ({ y: box.y + level - plans[index].wordY, h: box.h - (level - plans[index].wordY) });
    const left = lineAnatomy(compound.left, { ...box, ...lowered(0), w: half }, `${path}:a`, depth, offset + compound.leftStart);
    const right = lineAnatomy(compound.right, { ...box, ...lowered(1), x: box.x + half + gap, w: half }, `${path}:b`, depth, offset + compound.rightStart);
    return {
      nodes: [...left.nodes, ...right.nodes],
      links: [
        ...left.links,
        ...right.links,
        // A chain ties each piece to the next: a —@— b —~— c.
        ...bond(left, right),
      ],
      regions: [...left.regions, ...right.regions],
      root: left.root,
      tail: right.tail ?? right.root,
    };
  }

  const trimmed = line.trim();
  const base = offset + Math.max(0, line.indexOf(trimmed));
  const rawReading = readLine(trimmed);
  const spanAt = (range?: { start: number; end: number }) =>
    range ? { start: base + range.start, end: base + range.end } : undefined;
  // An open container is drawn holding … (line-slots.ts, open-forms.ts).
  const slots = shownSlots(readLineSlots(line));
  const kind = (role: string) => `${ANATOMY_KIND} + ${role}`;
  const wordId = `${path}:word`;
  // Where each slot sits follows the line: its slots stack in the order it
  // writes them, so a concept written first leads and one written last ends.
  const plan = planSlots(slots, box.w, depth, path);
  const { parts, reach } = plan;
  // A box shorter than the line (a short stage, a map's cell) draws it
  // shorter, but not by its words: the word, its frame and its title keep
  // their room, and the bands after it shrink together, so a body never rides
  // up into the title it is tied to. Where that would crush them past half
  // (a small cell), every band shrinks alike instead. The nodes keep their sizes.
  const wordEnd = plan.wordY + reach.below;
  const uniform = Math.min(1, box.h / plan.written);
  const after = plan.written > box.h ? (box.h - wordEnd) / (plan.written - wordEnd) : 1;
  const keepsWord = after >= 0.5;
  const fit = keepsWord ? after : uniform;
  const squeezed = (y: number): number => (keepsWord ? (y <= wordEnd ? y : wordEnd + (y - wordEnd) * fit) : y * fit);
  // A ( ) with the < > between it and its word leans aside, so its tie to
  // the expression passes beside the concept rather than through it; to the
  // right, clear of the focal square in the stage's lower left.
  const bands = bandsOf(slots);
  const leans = Boolean(slots.concept) && sceneLeans(bands);
  const geometry = (key: Slot): Place => {
    const span = plan.spans[key] ?? { y: 0, h: 0 };
    const share = key === "scene" && leans
      ? SCENE_LEANING
      : key === "definition"
        ? { x: activeLayout.definitionX, w: activeLayout.definitionW }
        : PLACES[key];
    const across = key === "scene" ? roomForSceneTitle(share, box.w, activeLayout.sceneR) : share;
    return { x: across.x, w: across.w, y: squeezed(span.y), h: squeezed(span.y + span.h) - squeezed(span.y) };
  };
  const heart = { x: box.x + box.w / 2, y: box.y + squeezed(plan.wordY) };
  const seat = { x: heart.x, y: heart.y - reach.lift };
  // A word that is marks only wears them as tabs like any other, and its slip
  // says its mode (~[scene]) or the sentence its mode writes (?["Does the ring
  // read?"]).
  const sentence = sentenceCaption(slots);
  // Read as particles, a [ ] mode is an atom bonded to its word, not a frame around it (below).
  const molecule = particlesOn() && path.startsWith("anatomy");
  const modeAtom = molecule && Boolean(slots.mode) && !sentence;
  const palette = paletteMode();
  const braceRoot = path === "anatomy" && !!slots.body && !slots.word && !slots.scene
    && !slots.mode && !slots.concept && !slots.charge && !slots.rest?.trim();
  const wordColor = wordColorIndex(slots.word, slots.charge, palette, trimmed);
  const nodes: FactshiftSimulationNode[] = [{
    id: wordId,
    identity: wordId,
    name: slots.word || "·",
    ...(braceRoot ? { braceRoot } : {}),
    ...(sentence ? { caption: sentence, wrap: captionWrap(box.w, depth), form: sentenceOf(slots.mode) ? "question" : "operator" } : {}),
    kind: kind("word"),
    r: reach.r,
    charge: -36,
    colorindex: wordColor,
    frame: modeAtom || sentence ? undefined : slots.mode,
    ...seat,
    span: spanAt(rawReading.word),
    ...(depth ? { anchor: seatAt(seat) } : { fx: seat.x, fy: seat.y }),
    text: { fontSize: depth ? NESTED_WORD_TITLE : WORD_TITLE },
    ...wornAt(wordId),
  }];
  const links: FactshiftSimulationLink[] = [];
  const regions: FactshiftRegion[] = [];
  const hold = (id: string, role: string, strength: number, colorindex: number) => {
    links.push({ source: wordId, target: id, strength, colorindex, kind: kind(role) });
  };
  // A mark glued to the name is a tab on the side it was written, not a letter
  // of the name, the nearest mark against the slip. It rides its word
  // (view/slip.ts): where the slip goes the tab goes, and nothing pulls it.
  // Tapping it crosses to the other side (line-verbs.ts).
  // Marks written after the whole expression (home{a}?) sit after the word too.
  const trailing = trailingMarksOf(slots);
  const sides = splitMarks(slots.word);
  sides.after = [...sides.after, ...trailing];
  const seatSide = (edge: "before" | "after", marks: string[], as: string = edge) => {
    const nearestFirst = edge === "before" ? [...marks].reverse() : marks;
    let within = 0;
    nearestFirst.forEach((mark, index) => {
      const words = wordsOf(reach.slip);
      const tab = tabOf(words.paper.h, mark, reach.size);
      const id = `${wordId}:${as}${index}`;
      const markColor = sideMarkColorIndex(mark, palette);
      nodes.push({
        id,
        identity: id,
        name: mark,
        mark: "",
        kind: kind(edge),
        r: tab.h / 2,
        collisionRadius: 0,
        charge: 0,
        colorindex: markColor,
        x: seat.x + words.x + tabSeat(edge, within, words.paper, tab),
        y: seat.y + words.y,
        rides: { on: wordId, edge, index },
        text: { fontSize: reach.size },
      });
      within += tab.w;
      hold(id, edge, 0, markColor);
    });
  };
  if (sides.name && (sides.before.length || sides.after.length)) {
    nodes[0].name = sides.name;
    // The word moves and acts by its outermost mark, written before it or after it (operator-physics.ts).
    nodes[0].mark = actingMarks(sides.before, sides.after);
    seatSide("before", sides.before);
    seatSide("after", sides.after);
  } else if (sentence) {
    // Marks alone have no other side to cross to, so their tabs are signs, not seats.
    seatSide("before", [...slots.word], "sign");
  }

  // The mode as an atom: as wide as its word, with the word set inside it,
  // bonded close to the right of the line's word and level with its upper
  // half, inside its own [ ] pair. garden[care] reads as garden bonded to
  // [care], a molecule of two, where the frame was a box around one. The
  // bond meets the atom's edge, not its word, and the brackets close on
  // the same edge.
  if (modeAtom) {
    const id = `${path}:mode`;
    const size = depth ? NESTED_WORD_TITLE : PART_TITLE;
    const r = Math.max(12, (slots.mode.length * size * CHAR) / 2 + 6);
    const at = { x: heart.x + reach.half + r + 26, y: heart.y - wordsHeight(reach.slip) * 0.35 };
    nodes.push({ id, identity: id, name: slots.mode, form: "mode", kind: kind("mode"), r, charge: -8, colorindex: RELATION_COLORINDEX.modes, x: at.x, y: at.y, span: spanAt(rawReading.slots.mode), anchor: seatAt(at), text: { fontSize: size, fy: onCenter(r, size) } });
    hold(id, "modes", RELATIONS.modes.strength, RELATION_COLORINDEX.modes);
    const pair = bracePair(["[", "]"], [`${path}:mode-open`, `${path}:mode-close`], [{ x: at.x - r - 12, y: at.y }, { x: at.x + r + 12, y: at.y }], 1, depth, kind);
    nodes.push(...pair.nodes);
  }

  if (plan.body) {
    // The { } region is tied to its word and hugs its contents tightly, wearing
    // its real Spw brace identity (`{ word }` / `{ word · N }`) with opening `{`
    // and closing `}` shoulders (region-rects.ts).
    const fold: NonNullable<FactshiftRegion["fold"]> = { word: slots.word, folded: plan.folded };
    // Its braces read as particles when the menu reads every line so, or when a hand stepped this body there.
    const paired = path.startsWith("anatomy") && isParticled(path, slots.word);
    const regionTint = bodyRegionColors(slots.word, palette, trimmed);
    const rawRegion = place(box, "definition", `${path}:definition`, "", geometry("definition"));
    const keptBody = keptRegion(`${path}:definition`);
    const fittedW = keptBody?.width ?? Math.min(rawRegion.width, Math.max(LEAST_BODY, plan.body.w));
    const ownerName = slots.word ? clip(slots.word, 18) : "";
    const bodyTitle = plan.folded
      ? (ownerName ? `{ ${ownerName} · folded }` : "{ folded }")
      : ownerName
        ? (parts.length > 1 ? `{ ${ownerName} · ${parts.length} }` : `{ ${ownerName} }`)
        : `{ ${parts.length} }`;
    const region: FactshiftRegion = {
      ...rawRegion,
      x: keptBody?.x ?? box.x + (box.w - fittedW) / 2,
      width: fittedW,
      title: bodyTitle,
      ...(regionTint ?? {}),
      ...(paired ? { outline: true } : {}),
      heldBy: wordId,
      fold,
      join: separatorOf(slots.body),
    };
    regions.push(region);
    // What this body's own law moves: its parts, and the words of the expressions it holds (local-forces.ts).
    const members: string[] = [];
    const body = plan.body;
    const squeeze = bodySqueeze(region.height, body.h);
    const lower = Math.max(0, (region.height - body.h) / 2);
    const shiftX = Math.max(0, (region.width - body.w) / 2);
    const separator = separatorOf(slots.body);
    const ordinal = isOrdinal(separator);
    const childIds: string[] = [];
    // Folded, the parts give way to one node: the brace and its contents, as
    // the line writes them. Read as particles, the words sit on a faint
    // bubble as wide as they are, level with the braces that close on it, so
    // the pair and the literal read across as { seed, water }.
    let literalHalf = 0;
    if (plan.folded) {
      const seat = body.seats[0];
      const look = body.looks[0];
      const id = `${path}:literal`;
      const at = { x: region.x + shiftX + seat.x, y: region.y + lower + squeeze.y(seat.y) };
      nodes.push({ id, identity: id, name: look.caption, caption: look.caption, form: "literal", wrap: look.wrap, kind: kind("literal"), r: look.r, charge: -6, colorindex: 6, x: at.x, y: at.y, anchor: seatAt(at) });
      members.push(id);
      literalHalf = look.w / 2;
    }
    const connectDirectParts = !plan.folded && body.seats.length > 0 && body.seats.length <= 6;
    for (const seat of plan.folded ? [] : body.seats) {
      const part = parts[seat.index];
      const look = body.looks[seat.index];
      const id = `${path}:part${seat.index}`;
      const at = { x: region.x + shiftX + seat.x, y: region.y + lower + squeeze.y(seat.y) - look.lift };
      // A part that is text (a field, a sentence, an entry) is a lighter dot under its words.
      const said = look.form ? { form: look.form, caption: look.caption } : {};
      nodes.push({ id, identity: id, name: part, ...said, ...wornAt(id), wrap: look.wrap, kind: kind("part"), r: look.r, charge: look.text ? -6 : -12, colorindex: partColorIndex(part, look.form, palette), x: at.x, y: at.y, span: spanAt(rawReading.parts[seat.index]), anchor: seatAt(at) });
      // Connect owner word directly to interior parts (zero pull so seats hold) so containment topology reads clearly.
      if (connectDirectParts) hold(id, "holds", 0, RELATION_COLORINDEX.holds);
      members.push(id);
      childIds[seat.index] = id;
    }
    // Each nested expression is laid out in its own box, the same way.
    for (const block of body.blocks) {
      const partSpan = spanAt(rawReading.parts[block.index]);
      const inner = lineAnatomy(parts[block.index], {
        x: region.x + shiftX + block.x,
        y: region.y + lower + squeeze.y(block.y),
        w: block.w,
        h: block.h * squeeze.factor,
      }, `${path}:part${block.index}`, depth + 1, partSpan?.start ?? base);
      nodes.push(...inner.nodes);
      links.push(...inner.links);
      regions.push(...inner.regions);
      childIds[block.index] = inner.root;
      if (!inner.root) continue;
      hold(inner.root, "holds", RELATIONS.holds.strength, RELATION_COLORINDEX.holds);
      members.push(inner.root);
    }
    // Seats and nested blocks are laid out separately, but the AST joins
    // consecutive parts in source order. A wrapped row keeps its visual gap.
    if (ordinal && childIds.length > 1) {
      const byId = new Map(nodes.map(node => [node.id, node]));
      const relation = separator === "." ? "accesses" : separator === "~>" ? "relays" : "follows";
      for (let index = 1; index < childIds.length; index++) {
        const source = byId.get(childIds[index - 1]);
        const target = byId.get(childIds[index]);
        if (!source || !target) continue;
        const alongRow = Math.abs((source.y ?? 0) - (target.y ?? 0)) < PART_R && (source.x ?? 0) < (target.x ?? 0);
        if (alongRow || relation === "relays" || layoutMode() === "typeset") {
          links.push({ source: childIds[index - 1], target: childIds[index], strength: RELATIONS[relation].strength, colorindex: RELATION_COLORINDEX[relation], kind: kind(relation), ...(relation === "accesses" ? { within: "body" } : {}) });
        }
      }
    }
    fold.members = members;
    const mark = localMarkOf(slots.word);
    if (mark) region.local = { mark, members, depth };
    // Read as particles, the body's braces are a pair charged by how many
    // things it holds, seated just outside what it holds: past the widest
    // title at either end, and level with the middle of its members' dots,
    // so the line between them passes behind the dots and under no title.
    if (paired) {
      const r = depth ? NESTED_PARTICLE_R : PARTICLE_R;
      const reach = r + (depth ? NESTED_PARTICLE_SIZE : PARTICLE_SIZE) * 0.3 + 2;
      const seats = plan.folded ? body.seats.slice(0, 1) : body.seats;
      const spans = [
        ...seats.map(seat => {
          const half = plan.folded ? literalHalf : body.looks[seat.index].w / 2;
          return { left: shiftX + seat.x - half, right: shiftX + seat.x + half };
        }),
        ...(plan.folded ? [] : body.blocks).map(block => ({ left: shiftX + block.x, right: shiftX + block.x + block.w })),
      ];
      const left = Math.max(region.x + PAD + r, region.x + Math.min(...spans.map(span => span.left)) - reach);
      const right = Math.min(region.x + region.width - PAD - r, region.x + Math.max(...spans.map(span => span.right)) + reach);
      const ys = nodes.filter(node => members.includes(String(node.id))).map(node => node.y ?? region.y);
      const y = ys.length ? (Math.min(...ys) + Math.max(...ys)) / 2 : region.y + region.height / 2;
      const pair = bracePair(["{", "}"], [`${path}:open`, `${path}:close`], [{ x: left, y }, { x: right, y }], Math.max(1, members.length), depth, kind);
      nodes.push(...pair.nodes);
      if (!plan.folded) links.push(pair.link);
    }
  }

  if (slots.concept) {
    const id = `${path}:concept`;
    const name = `<${slots.concept}>`;
    const title = slotTitle("concept", name, slotAcross("concept", box.w), depth ? activeLayout.nestedPrimedR : activeLayout.primedR, path);
    const region = closeOn(place(box, "concept", `${path}:concept-region`, "", geometry("concept")), title.paper);
    regions.push(region);
    const at = slotSeat(region);
    nodes.push({ id, identity: id, name, ...wornAt(id), wrap: title.wrap, kind: kind("concept"), r: depth ? activeLayout.nestedPrimedR : activeLayout.primedR, charge: -20, colorindex: 8, x: at.x, y: at.y, span: spanAt(rawReading.slots.concept), anchor: seatAt(at) });
    // Tied once the rest of the reading is laid out (below).
  }
  // The word as drawn: its circle, its frame and the frame's label, and its
  // title, so an outline wraps the label rather than striking through it.
  const word = { left: heart.x - reach.half, right: heart.x + reach.half, top: heart.y - reach.above, bottom: heart.y + reach.below };
  if (slots.scene) {
    const id = `${path}:scene`;
    const name = `(${slots.scene})`;
    const title = slotTitle("scene", name, slotAcross("scene", box.w, leans), activeLayout.sceneR, path);
    const region = closeOn(place(box, "scene", `${path}:scene-region`, "", geometry("scene")), title.paper);
    regions.push(region);
    const at = slotSeat(region);
    nodes.push({ id, identity: id, name, ...wornAt(id), wrap: title.wrap, kind: kind("scene"), r: activeLayout.sceneR, charge: -8, colorindex: 12, x: at.x, y: at.y, span: spanAt(rawReading.slots.scene), anchor: seatAt(at) });
    // A ( ) applies to the word with its body, not to the word alone
    // (creator, 2026-10-30): it is tied to an outline of the two, and what
    // it is (a scope, an argument) is left to the line.
    const body = regions.find(each => each.id === `${path}:definition`);
    const left = Math.min(body?.x ?? Infinity, word.left) - OUTLINE_PAD;
    const right = Math.max(body ? body.x + body.width : -Infinity, word.right) + OUTLINE_PAD;
    const top = word.top - OUTLINE_PAD;
    const bottom = Math.max(body ? body.y + body.height : -Infinity, word.bottom) + OUTLINE_PAD;
    regions.push({
      id: `${path}:expression`,
      title: "",
      x: left,
      y: top,
      width: right - left,
      height: bottom - top,
      fill: "none",
      stroke: EXPRESSION_STROKE,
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
    const read = regions.filter(each => each.id === `${path}:definition` || each.id === `${path}:scene-region`);
    const left = Math.min(word.left, ...read.map(each => each.x)) - OUTLINE_PAD * 2;
    const right = Math.max(word.right, ...read.map(each => each.x + each.width)) + OUTLINE_PAD * 2;
    const top = Math.min(word.top, ...read.map(each => each.y)) - OUTLINE_PAD * 2;
    const bottom = Math.max(word.bottom, ...read.map(each => each.y + each.height)) + OUTLINE_PAD * 2;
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
      stroke: READING_STROKE,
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
  // What no slot reads stays on the page as written, under the reading: the
  // canvas shows where its reading stops instead of dropping the rest.
  if (slots.rest?.trim() && !(trailing && sides.name)) {
    const filled = regions.filter(each => !each.empty);
    const bottom = Math.max(word.bottom, ...filled.map(each => each.y + each.height)) + OUTLINE_PAD;
    const restText = slots.rest.trim();
    // Words after an operation are the contour it is about. Anything else is
    // where the reading stopped, and stays labelled as unread.
    const title = isContour(restText) ? restText : `unread ${restText}`;
    regions.push({
      id: `${path}:rest`,
      title,
      x: box.x + box.w * 0.08,
      y: bottom,
      width: box.w * 0.84,
      height: 28,
      fill: UNREAD_FILL,
      stroke: UNREAD_STROKE || OUTLINE_STROKE,
      effects: {},
    });
  }
  if (slots.charge) {
    const id = `${path}:charge`;
    const chargeColor = chargeColorIndex(slots.charge, palette);
    // A charge leans on its word from the left, level with it.
    const paper = paperFor({ kind: kind("charge"), name: slots.charge, r: 12, text: { fontSize: 12 } });
    const at = { x: Math.max(box.x + paper.w / 2, heart.x - reach.half - paper.w / 2 - 14), y: heart.y };
    nodes.push({ id, identity: id, name: slots.charge, kind: kind("charge"), r: 12, charge: -10, colorindex: chargeColor, x: at.x, y: at.y, anchor: { ...at, strength: 0.15 }, text: { fontSize: 12 } });
    hold(id, "charges", 0.5, chargeColor);
  }
  return { nodes, links, regions, root: wordId };
}

/** Words and referents that recur in one concept echo each other across marks and walls. */
export function resonate(nodes: FactshiftSimulationNode[]): FactshiftSimulationLink[] {
  return resonateNodes(nodes, ANATOMY_KIND);
}

const isAnatomy = (kind: unknown): boolean => String(kind ?? "").split(" + ").includes(ANATOMY_KIND);

let previousProjectedLine = "";

// A line takes a column of the canvas, not all of it, so more than one
// concept fits beside it; on a phone the column is the canvas's width. It is
// as tall as it reads, from near the top, so its word stays put while the
// line is edited; only a line taller than the stage is drawn shorter.
const LINE_MAX_W = 620;
const LINE_FOOT = 24;

let lastProjectionDevice = "";

/** Number of explicit written reference links (`@target`, `~"#anchor"`, `part.>`) on the last projection. */
export let lastProjectedRefCount = 0;

/** The line a rule in hand reads: drawn as a held line is, but none of the held line's verbs or edits reach it. */
export const READING_KIND = "reading";
const isReading = (kind: unknown): boolean => String(kind ?? "").split(" + ").includes(READING_KIND);
/** The share of the stage a rule in hand takes above the line it reads, and the gap between them. */
const RULE_SHARE = 0.34;
const RULE_GAP = 0.04;
let previousReadingLine = "";

/** A held line's nodes and links, kinded as the line a rule reads instead. */
function asReading<T extends object>(items: T[]): T[] {
  for (const item of items) {
    const kinded = item as { kind?: unknown };
    kinded.kind = String(kinded.kind ?? "").split(" + ").map(part => (part === ANATOMY_KIND ? READING_KIND : part)).join(" + ");
  }
  return items;
}

/**
 * The line a rule in hand reads, laid out below the rule in its own band and read under the
 * visit's rules, carried from its last drawing so a step of a rule moves it and does not redraw it.
 */
function readUnderRules(reading: string, viewport: Parameters<typeof stageBoxForLine>[0], above: Box, existing: FactshiftSimulationNode[]): Anatomy {
  const profile = stageBoxForLine(viewport, expressionShapeOf(reading));
  const top = above.y + above.h * (RULE_SHARE + RULE_GAP);
  const box = { x: profile.box.x, w: profile.box.w, y: top, h: above.y + above.h - top };
  const prevLayout = activeLayout;
  activeLayout = profile;
  let read: Anatomy;
  try {
    read = lineAnatomy(reading, box, READING_KIND);
  } finally {
    activeLayout = prevLayout;
  }
  asReading(read.nodes);
  asReading(read.links);
  carryAcrossEdit(existing.filter(node => isReading(node.kind)), read.nodes, previousReadingLine, reading);
  previousReadingLine = reading;
  shadeLine(read.nodes, read.regions, box);
  // Round what is drawn, with a row over it for the title.
  const { left, right, top: first, bottom } = extentOf(read);
  read.regions.push({ id: `${READING_KIND}:frame`, title: "read under the rules", x: left - 22, y: first - 26, width: right - left + 44, height: bottom - first + 44, fill: "none", stroke: "rgba(245, 222, 179, 0.22)", effects: {}, outline: true });
  return read;
}

/** How the held line is set, on a page of type (line-typeset.ts). */
let heldSetting: Setting | undefined;

/**
 * A line laid out for the stage as it is, and nothing drawn. `setting`: how to
 * set it as type, rather than as suits it. `inHand`: a loose word that is on its
 * way into it.
 */
function layOut(line: string, setting?: Setting, inHand?: FactshiftSimulationNode) {
  const spwashi = ensureSpwashiInterface();
  const width = spwashi.parameters.width ?? window.innerWidth;
  const height = spwashi.parameters.height ?? window.innerHeight;
  const coarse = typeof window !== "undefined" && Boolean(window.matchMedia?.("(pointer: coarse)").matches);
  const viewport = { width, height, coarse, layoutMode: layoutMode(), scale: layoutScale(), ...readSafeInsets() };
  const profile = stageBoxForLine(viewport, expressionShapeOf(line));
  // A rule in hand (physics-shaders.ts) takes the top of the stage, and the line it reads the rest.
  const reading = readingLine(line);
  const lineBox = reading ? { ...profile.box, h: profile.box.h * RULE_SHARE } : profile.box;
  const prevLayout = activeLayout;
  activeLayout = profile;
  try {
    const anatomy = layPictured(line, lineBox, inHand);
    const set = layoutMode() === "typeset" ? setAsType(anatomy, lineBox, { w: width * 0.92, h: lineBox.h * 0.9 }, setting) : undefined;
    return { anatomy, set, profile, reading, viewport };
  } finally {
    activeLayout = prevLayout;
  }
}

/**
 * A line laid out with its words' pictures. Which word wears one is read off the
 * line laid out without any, and a line that has them is as tall as it needs to
 * be: a picture is not squeezed, the camera stands back.
 */
function layPictured(line: string, box: Box, inHand?: FactshiftSimulationNode): Anatomy {
  const plain = lineAnatomy(line, box);
  pictures = wornIn(plain.nodes, inHand);
  if (!pictures.size) return plain;
  try {
    return lineAnatomy(line, { ...box, h: Math.max(box.h, planOf(line, box.w, 0, ANATOMY_KIND).height) });
  } finally {
    pictures = new Map();
  }
}

/** Where everything in a line would stand if it were the one held: what a word in hand is shown before it is let go (type-draft.ts). */
export function draftAnatomy(line: string, inHand?: FactshiftSimulationNode): Anatomy {
  const { anatomy, profile } = layOut(line, heldSetting, inHand);
  if (!isRuleLine(line)) shadeLine(anatomy.nodes, anatomy.regions, profile.box);
  return anatomy;
}

/** Replace whatever line was on the canvas with this one; other nodes and regions stay. */
export function projectLineAnatomy(line: string): number {
  const spwashi = ensureSpwashiInterface();
  const { anatomy, set, profile, reading, viewport } = layOut(line);
  const { width, height } = viewport;
  heldSetting = set;
  if (typeof document !== "undefined") {
    document.body.dataset.device = profile.device;
  }
  const echoes = resonate(anatomy.nodes);
  const refs = linkNodeReferences(anatomy.nodes, [...anatomy.links, ...echoes], ANATOMY_KIND, RELATION_COLORINDEX.refers, referencesWord());
  lastProjectedRefCount = refs.length;
  const existing = getNodeCollection();
  const previousAnatomy = existing.filter(node => isAnatomy(node.kind));
  const retainedNodes = existing.filter(node => !isAnatomy(node.kind) && !isReading(node.kind));
  // When crossing device bands (e.g. phone portrait ↔ landscape), re-seat cleanly instead of keeping stale coordinates.
  if (!lastProjectionDevice || lastProjectionDevice === profile.device) {
    carryAcrossEdit(previousAnatomy, anatomy.nodes, previousProjectedLine, line);
  }
  // Under a shader (?shader=, or a run's ^node rules) the same line reads with its own scale, colour and
  // seats (physics-shaders.ts): after the carry, so a size or place a hand gave is where it starts. A rule
  // is drawn as written: the rules read the line it reads, not the rule.
  if (!isRuleLine(line)) shadeLine(anatomy.nodes, anatomy.regions, profile.box);
  const read = reading
    ? readUnderRules(reading, viewport, profile.box, existing)
    : null;
  for (const drawn of [anatomy.nodes, read?.nodes ?? []]) weigh(drawn).forEach((weight, at) => { drawn[at].weight = weight; });
  lastProjectionDevice = profile.device;
  previousProjectedLine = line;
  // A pinned word holds its place in any line that says it; a line that does not gets a faint mark there (identity-pins.ts).
  anatomy.nodes.push(...applyPins(anatomy.nodes, width, height, ANATOMY_KIND, line));
  const projected = [...anatomy.nodes, ...(read?.nodes ?? [])].map((node, index) => NODE_MANAGER.processNode(node, retainedNodes.length + index));
  replaceNodeCollection([...retainedNodes, ...projected]);
  replaceLinkCollection([...spwashi.links.filter(link => !isAnatomy(link.kind) && !isReading(link.kind)), ...anatomy.links, ...echoes, ...refs, ...(read?.links ?? [])]);
  spwashi.regions = [
    ...(spwashi.regions ?? []).filter(region => !region.id.startsWith("anatomy") && !region.id.startsWith(READING_KIND)),
    ...anatomy.regions,
    ...(read?.regions ?? []),
  ];
  treeRedrawn();
  return projected.length;
}
