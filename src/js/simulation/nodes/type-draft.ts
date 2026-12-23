// On a page of type a word is moved by setting the page again (=layout[typeset],
// modes/spw/line-typeset.ts). While it is in hand over a body, that body opens
// where the word would be read, a blank marks the place, and the other words
// close up or make room. Let go there, the line is written that way. Off every
// body the page is as it was, and the word is only placed (handling/line-up.ts).
// A word that holds something takes all of it along, and a loose word joins the
// line where it is let in. In every other layout a drop is read by the hand's
// mode (anatomy-drop.ts, free-drop.ts); here, only a hand that just moves
// things (drag-mode.ts) leaves the line alone.
import { draftAnatomy, editLine, segmentsOf } from "../../modes/spw/line-anatomy";
import { getHeldLine, setHeldLine } from "../../modes/spw/held-line";
import { layoutMode } from "../../modes/spw/reading";
import { ensureSpwashiInterface } from "../../spwashi/interface";
import { isWithin, moveInLine, placeAfter, type Move } from "../../../ts/spw/line-move";
import { readBefore, type Written } from "../../../ts/simulation/view/reading-order";
import { isOneRow, wordsHeight } from "../../../ts/simulation/view/picture";
import { CLOSE, lookOf, sheetOf } from "../../../ts/simulation/view/slip";
import type { FactshiftRegion, FactshiftSimulationNode } from "../../../ts/types/global";
import { getDragMode } from "./drag-mode";
import { isFreeForLine, partOf, settle } from "./free-drop";
import { getNodeCollection } from "./management/collection";
import { paperOn, titleSize } from "./attr/paper";
import { showLines } from "./handling/line-up";
import { isNodeSelected, setSelection } from "../selection";

interface Seat { anchor: FactshiftSimulationNode["anchor"]; fx: FactshiftSimulationNode["fx"]; fy: FactshiftSimulationNode["fy"] }
interface Draft {
  node: FactshiftSimulationNode;
  move: Move;
  line: string;
  /** Where the word would stand: its middle. */
  seat?: { x: number; y: number };
  /** The page as it was before the word was picked up. */
  seats: Map<FactshiftSimulationNode, Seat>;
  boxes: Map<FactshiftRegion, Pick<FactshiftRegion, "x" | "y" | "width" | "height">>;
}

let draft: Draft | null = null;
// How far past its braces a body still takes a word, so that the rows of a page meet.
const REACH = 4;

const isOfLine = (each: { id?: unknown }): boolean => String(each.id ?? "").startsWith("anatomy:");
const placeOf = (id: unknown): string[] => segmentsOf(String(id));
const idOf = (place: readonly string[]): string => ["anatomy", ...place].join(":");
const bodies = (): FactshiftRegion[] => (ensureSpwashiInterface().regions ?? []) as FactshiftRegion[];
const seatOf = (node: FactshiftSimulationNode) => ({ x: node.placed || node.fx == null ? node.anchor?.x ?? node.x ?? 0 : node.fx, y: node.placed || node.fy == null ? node.anchor?.y ?? node.y ?? 0 : node.fy });

/** Whether letting go could change the line at all. */
const isWriting = (): boolean => layoutMode() === "typeset" && getDragMode() !== "moves";

/** What a word of the line stands for when it is moved: itself, or for the word of an expression, all of it. Null when it is not moved this way. */
function placeInHand(node: FactshiftSimulationNode): string[] | null {
  if (!isOfLine(node) || !node.set || node.rides) return null;
  const place = placeOf(node.id);
  if (place.length > 1 && place.at(-1) === "word") place.pop();
  return /^(?:part\d+|scene|concept)$/.test(place.at(-1) ?? "") ? place : null;
}

/** The body a point is over: the innermost that is drawn by its words, and not one the thing in hand holds. */
function bodyAt(at: { x: number; y: number }, from: string[] | null): string[] | null {
  const over = bodies()
    .filter(each => isOfLine(each) && each.id.endsWith(":definition") && !each.outline && !each.empty && !each.fold?.folded)
    .filter(each => at.x >= each.x - REACH && at.x <= each.x + each.width + REACH && at.y >= each.y - REACH && at.y <= each.y + each.height + REACH)
    .map(each => ({ place: placeOf(each.id).slice(0, -1), size: each.width * each.height }))
    .filter(({ place }) => !from || !isWithin(place, from))
    .sort((a, b) => a.size - b.size);
  return over[0]?.place ?? null;
}

/** What a body holds, in the order it is read, each with all it holds; without the one in hand. */
function wordsIn(body: string[], from: string[] | null): Written[] {
  const nodes = getNodeCollection().filter(isOfLine);
  const regions = bodies().filter(each => isOfLine(each) && !each.outline && !each.empty);
  const words: Written[] = [];
  for (let index = 0; ; index++) {
    const place = [...body, `part${index}`];
    const inside = (each: { id?: unknown }) => isWithin(placeOf(each.id), place);
    const slips = nodes.filter(each => inside(each) && !each.rides && lookOf(each) !== "disc");
    const pairs = regions.filter(inside);
    if (!slips.length && !pairs.length) return words;
    if (from && isWithin(place, from)) continue;
    const boxes = [
      ...slips.map(each => {
        const paper = paperOn(each);
        const sheet = sheetOf(paper);
        const { x, y } = seatOf(each);
        return { left: x + sheet.x, right: x + sheet.x + sheet.w, top: y + paper.h / 2 - wordsHeight(paper), bottom: y + paper.h / 2 };
      }),
      ...pairs.map(each => ({ left: each.x, right: each.x + each.width, top: each.y, bottom: each.y + each.height })),
    ];
    const isTall = slips.some(each => !isOneRow(paperOn(each), titleSize(each)));
    const over = Math.max(0, ...slips.map(each => paperOn(each).h - wordsHeight(paperOn(each))));
    words.push({
      left: Math.min(...boxes.map(each => each.left)),
      right: Math.max(...boxes.map(each => each.right)),
      top: Math.min(...boxes.map(each => each.top)),
      bottom: Math.max(...boxes.map(each => each.bottom)),
      alone: Boolean(pairs.length) || isTall,
      over,
    });
  }
}

/** Put the page back as it was before the word was picked up. */
function putBack({ node, seats, boxes }: Draft): void {
  seats.forEach((seat, each) => {
    each.anchor = seat.anchor;
    if (each === node || each.placed) return;
    each.fx = seat.fx;
    each.fy = seat.fy;
  });
  boxes.forEach((box, region) => Object.assign(region, box));
}

/** Set the page as the line would read, round the line's own word, which stays where it is. */
function setAs(now: Draft): void {
  const { line, move, node, seats } = now;
  const next = draftAnatomy(line, isOfLine(node) ? undefined : node);
  const slips = new Map(next.nodes.map(each => [String(each.id), each]));
  const pairs = new Map(next.regions.map(each => [each.id, each]));
  const then = (id: unknown): string => idOf(placeAfter(placeOf(id), move));
  let dx = 0;
  let dy = 0;
  for (const [each, seat] of seats) {
    const to = slips.get(then(each.id));
    if (seat.fx == null || seat.fy == null || each.placed || to?.fx == null || to.fy == null) continue;
    [dx, dy] = [seat.fx - to.fx, seat.fy - to.fy];
    break;
  }
  for (const [each, seat] of seats) {
    const to = slips.get(then(each.id));
    if (!to) continue;
    if (to.anchor) each.anchor = { ...to.anchor, x: to.anchor.x + dx, y: to.anchor.y + dy };
    if (each === node || each.placed || seat.fx == null || to.fx == null || to.fy == null) continue;
    each.fx = to.fx + dx;
    each.fy = to.fy + dy;
  }
  // The word itself, or the one a loose node would become.
  const taken = slips.get(idOf([...placeAfter(move.into, move), `part${move.index}`]))?.anchor ?? slips.get(idOf([...placeAfter(move.into, move), `part${move.index}`, "word"]))?.anchor;
  now.seat = taken && { x: taken.x + dx, y: taken.y + dy };
  for (const region of bodies()) {
    const to = isOfLine(region) && pairs.get(then(region.id));
    if (to) Object.assign(region, { x: to.x + dx, y: to.y + dy, width: to.width, height: to.height });
  }
}

/** The blank a word in hand would fill, under its letters. */
function showBlank({ node, seat }: Draft): void {
  if (!seat) return;
  const paper = paperOn(node);
  const sheet = sheetOf(paper);
  const size = titleSize(node);
  const left = seat.x + sheet.x + (size * CLOSE) / 2;
  const base = seat.y + (paper.row ?? 0) + size * 0.35 + 7;
  showLines([`M${Math.round(left)} ${Math.round(base)}H${Math.round(left + sheet.w - size * CLOSE)}`]);
}

/** Hold a word over the page: true while a body takes it, set the way the line would read. */
export function draftAt(node: FactshiftSimulationNode, at: { x: number; y: number }): boolean {
  const from = placeInHand(node);
  const into = isWriting() && (from || isFreeForLine(node)) ? bodyAt(at, from) : null;
  if (!into) {
    dropDraft();
    return false;
  }
  document.body.dataset.typeDraft = "";
  draft ??= {
    node,
    move: { from, into, index: -1 },
    line: getHeldLine(),
    seats: new Map(getNodeCollection().filter(isOfLine).map(each => [each, { anchor: each.anchor, fx: each.fx, fy: each.fy }])),
    boxes: new Map(bodies().filter(isOfLine).map(each => [each, { x: each.x, y: each.y, width: each.width, height: each.height }])),
  };
  const move: Move = { from, into, index: readBefore(wordsIn(into, from), at) };
  if (move.index !== draft.move.index || move.into.join() !== draft.move.into.join()) {
    draft.move = move;
    draft.line = moveInLine(editLine, getHeldLine(), move, from ? "" : partOf(node));
    if (draft.line === getHeldLine()) {
      putBack(draft);
      draft.seat = node.anchor;
    } else setAs(draft);
  }
  showBlank(draft);
  return true;
}

/** Leave the page as it was. */
export function dropDraft(): void {
  if (!draft) return;
  putBack(draft);
  end();
}

function end(): void {
  draft = null;
  delete document.body.dataset.typeDraft;
  showLines([]);
}

/** Let the word go where the page has opened for it: "set" when the line was written again, "home" when it is back in its own place, null when no body had it. */
export function setDraft(node: FactshiftSimulationNode): "set" | "home" | null {
  if (!draft || draft.node !== node) return null;
  const { line, move } = draft;
  end();
  if (!move.from) return settle(node, line, `${partOf(node)} into { }`) ? "set" : null;
  // In the line's hands again, not a person's: it goes to its seat.
  node.placed = false;
  node.fx = node.fy = undefined;
  if (line === getHeldLine()) return "home";
  const isPicked = isNodeSelected(node);
  const now = idOf(placeAfter(placeOf(node.id), move));
  if (isPicked) setSelection([]);
  setHeldLine(line);
  // Places are numbered along the line, so the pick follows the word and not its number.
  const word = isPicked && getNodeCollection().find(each => each.id === now);
  if (word) setSelection([word]);
  return "set";
}
