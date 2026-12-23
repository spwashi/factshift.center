// What a hand does on a body. Slow changes an amount; quick changes a state.
// A slow drag moves the body (or, from its side edge, moves that side), and
// a slow pinch resizes it, both kept like any container a hand changed
// (region-overrides.ts). A quick flick or a quick pinch is an act: the
// transient move or resize is taken back and the act is done instead, the
// way a node let go slowly stays and a thrown one goes home.
//
// The acts follow the axes the canvas reads by (factshift-theory-of-mind):
//   pinch       depth   a quick close folds the body to its braces as
//                       written; a quick spread draws its parts again
//   ↑ ↓         strata  the body one stratum up (as written → by its parts
//                       → as particles) or down (brace-folds.ts)
//   from an     breadth a flick in from the left edge, the opener's side,
//   edge                frames the sibling body before it; in from the
//                       right edge, the closer's side, the one after: the
//                       screen's own edges step back and forward the same way
//   ← →         breadth inside the body, the parts: the content moves with
//                       the finger, so → brings the part before
//   ↖ ↘         the ring's corners (verb-ring.ts): ↖ selects its parts,
//                       ↘ opens it as written to edit
//   ↗ ↙         depth   the camera one level in (its first nested body) or
//                       out (its parent body, else the whole stage)
// Every direction keeps the compass's sign (ui/compass.ts): up goes in,
// down comes out, as on the frame; rightward brings what came before.
// Every act says what it did beside the handle (handle-said.ts) and never
// rewrites the line; ↘'s editor writes it only when the reader settles it.
import type { FactshiftRegion, FactshiftSimulationNode } from "../../../ts/types/global";
import { ensureSpwashiInterface } from "../../spwashi/interface";
import { nodeLandmark, regionLandmark, sayNearHandle } from "../../ui/handle-said";
import { resetStageView, zoomToBox } from "../../simulation/camera";
import { setSelection } from "../../simulation/selection";
import { getAllNodes } from "../../simulation/nodes/data/selectors/multiple";
import { renameNode } from "../../simulation/editable-node";
import { bodyPathOf, stepStratum } from "./brace-folds";
import { foldHeldBody, redrawHeldLine } from "./held-line";
import { keepRegion } from "./region-overrides";
import { enclosingBody, framedRegionId } from "./tree-place";
import { upHref } from "./frame-address";
import { bodyFlick } from "../../ui/compass";
import { boundDatum } from "../../util/bound-datum";

/** Quick is under this long from touch to lift. */
export const QUICK_MS = 280;
/** A flick travels at least this far; a quick pinch scales at least this much either way. */
export const FLICK_PX = 36;
const QUICK_CLOSE = 0.8;
const QUICK_SPREAD = 1.25;
/** A touch this close to a body's side edge starts from that edge. */
export const EDGE_PX = 24;
const MIN_W = 80;
const MIN_H = 60;

export type Zone = "left" | "right" | "inside";

const bodies = (): FactshiftRegion[] =>
  (ensureSpwashiInterface().regions ?? []).filter(region => region.fold && region.id.startsWith("anatomy") && !region.empty);

/** A held line's body, foldable: the only regions these acts take. */
export const isHeldBody = (region: FactshiftRegion | undefined): region is FactshiftRegion =>
  Boolean(region?.fold && region.id.startsWith("anatomy") && !region.empty);

/** The innermost body under a point on screen, if any. */
export function bodyAt(clientX: number, clientY: number): FactshiftRegion | null {
  for (const element of document.elementsFromPoint(clientX, clientY)) {
    const region = boundDatum<FactshiftRegion>(element.closest?.("g.region-group.region-body"));
    if (isHeldBody(region)) return region;
  }
  return null;
}

/** Bodies in reading order: by the numbers in their paths, part by part. */
const order = (path: string): number[] => path.split(":").slice(1).map(step => (step === "a" ? 0 : step === "b" ? 1 : Number(step.replace("part", "")) + 2));
const before = (a: string, b: string): number => {
  const [x, y] = [order(a), order(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) if ((x[i] ?? -1) !== (y[i] ?? -1)) return (x[i] ?? -1) - (y[i] ?? -1);
  return 0;
};
const pathOf = (region: FactshiftRegion): string => bodyPathOf(region.id) ?? "";
const nameOf = (region: FactshiftRegion): string => `${region.fold?.word || "·"}{…}`;

/** What each law does to a body's parts, for saying why they move as they do (local-forces.ts). */
const LAW_SAYS: Record<string, string> = {
  ".": "its parts settle: ground",
  "^": "its parts lift: ascension",
  "*": "its parts are heavy: value",
  "~": "its parts drift: potential",
  "=": "its parts hold still: configuration",
  "@": "its parts lean in: perspective",
  "?": "its parts open out: wonder",
  "!": "its parts make room: action",
  "%": "its parts level: measure",
};

/** Why this body moves as it does, or nothing when it keeps the field's physics. */
export const lawOf = (region: FactshiftRegion): string => LAW_SAYS[region.local?.mark ?? ""] ?? "";

function frame(region: FactshiftRegion | undefined, said: string): void {
  walkedPart = null;
  if (!region) {
    sayNearHandle(said);
    return;
  }
  zoomToBox(region);
  const law = lawOf(region);
  sayNearHandle(`${nameOf(region)} · ${said}${law ? ` · ${law}` : ""}`, { at: regionLandmark(region.id), kind: "body" });
}

/** Siblings share a parent, including when a compound intervenes. */
function siblingsOf(parent: FactshiftRegion | undefined): FactshiftRegion[] {
  const all = bodies();
  const byId = new Map(all.map(body => [body.id, body]));
  return all.filter(body => enclosingBody(body, byId) === parent)
    .sort((a, b) => before(pathOf(a), pathOf(b)));
}

const parent = (region: FactshiftRegion) => enclosingBody(region, new Map(bodies().map(body => [body.id, body])));
const firstChild = (region: FactshiftRegion) => siblingsOf(region)[0];

function sibling(region: FactshiftRegion, by: 1 | -1): FactshiftRegion | undefined {
  const row = siblingsOf(parent(region));
  return row[row.indexOf(region) + by];
}

const memberPath = (node: FactshiftSimulationNode): string => String(node.id ?? "").replace(/:word$/, "");

/** A body's members in the order the line says them. */
export const membersOf = (region: FactshiftRegion): FactshiftSimulationNode[] => {
  const ids = new Set(region.fold?.members ?? []);
  return getAllNodes().filter(node => ids.has(String(node.id))).sort((a, b) => before(memberPath(a), memberPath(b)));
};

/** Which part ← → last reached in each body, by its path. */
const stepped = new Map<string, number>();

function stepPart(region: FactshiftRegion, by: 1 | -1): void {
  const members = membersOf(region);
  if (!members.length) return sayNearHandle(`${nameOf(region)} holds nothing to step through`);
  const at = stepped.get(region.id);
  const next = at === undefined ? (by > 0 ? 0 : members.length - 1) : Math.max(0, Math.min(members.length - 1, at + by));
  stepped.set(region.id, next);
  walkedBody = region.id;
  walkedPart = next;
  setSelection([members[next]]);
  sayNearHandle(`${nameOf(region)} · ${members[next].name ?? "·"} (${next + 1} of ${members.length})`, { at: nodeLandmark(members[next].id), kind: "part" });
}

function stepStrata(region: FactshiftRegion, by: 1 | -1): void {
  const word = region.fold?.word ?? "";
  const now = stepStratum(pathOf(region), word, by);
  if (now === "question") return sayNearHandle(`${word}{…} stays open: a question closes when the line answers it`);
  redrawHeldLine();
  sayNearHandle(`${nameOf(region)} · ${["as written", "by its parts", "as particles"][now]}`, { at: regionLandmark(region.id), kind: "body" });
}

/** Which of the framed body's members the keys are on. */
let walkedPart: number | null = null;
let walkedBody = "";

export function selectBodyMember(region: FactshiftRegion, index: number): void {
  const members = membersOf(region);
  if (members[index]) selectPart(region, members, index);
}

/** The body a member holds, if it holds one. */
const bodyOfMember = (member: FactshiftSimulationNode | undefined): FactshiftRegion | undefined => {
  const path = String(member?.id ?? "").replace(/:word$/, "");
  return bodies().find(region => pathOf(region) === path);
};

function selectPart(region: FactshiftRegion, members: FactshiftSimulationNode[], at: number, said = ""): void {
  walkedBody = region.id;
  walkedPart = at;
  setSelection([members[at]]);
  const more = bodyOfMember(members[at]) ? " · holds more" : "";
  sayNearHandle(`${said ? `${said} · ` : ""}${members[at].name ?? "·"} (${at + 1} of ${members.length})${more}`, { at: nodeLandmark(members[at].id), kind: "part" });
}

/** Frame a body and stand on one of its members. */
function standIn(region: FactshiftRegion, at: number, said: string): void {
  const law = lawOf(region);
  zoomToBox(region);
  const members = membersOf(region);
  if (!members.length) {
    walkedPart = null;
    return sayNearHandle(`${nameOf(region)} holds nothing`);
  }
  selectPart(region, members, Math.max(0, Math.min(at, members.length - 1)), `${said}${law ? ` · ${law}` : ""}`);
}

/**
 * Walk the line's tree with the keys. The place is always one member of one
 * body: down from the whole line stands on the outermost body's first member;
 * across steps its members, leaves and bodies alike; down on one that holds a
 * body goes in; up comes out to the member it was. At each end it says so and
 * the place does not change.
 */
export function walkBodies(direction: "out" | "in" | "before" | "after"): void {
  // Out from the whole line of an entered page is the page it was entered
  // from, as a swipe down there is (frame-context.ts): Shift+↑ walks all the way out.
  const up = direction === "out" && !framedRegionId() ? upHref() : null;
  if (up) {
    window.location.assign(up);
    return;
  }
  const all = bodies();
  if (!all.length) return sayNearHandle("this line holds no body");
  const here = all.find(region => region.id === framedRegionId());
  if (!here || walkedBody !== here.id || walkedPart === null) {
    if (!here) {
      if (direction === "out") return sayNearHandle("the whole line");
      return standIn(all.sort((a, b) => before(pathOf(a), pathOf(b)))[0], 0, "in");
    }
    if (direction === "out") {
      const up = parent(here);
      if (!up) {
        resetStageView();
        return sayNearHandle("the whole line");
      }
      return standIn(up, membersOf(up).findIndex(member => bodyOfMember(member) === here), `${nameOf(up)}`);
    }
    return standIn(here, 0, nameOf(here));
  }
  const members = membersOf(here);
  if (direction === "out") {
    const up = parent(here);
    if (up) return standIn(up, membersOf(up).findIndex(member => bodyOfMember(member) === here), `${nameOf(up)}`);
    walkedPart = null;
    setSelection([]);
    resetStageView();
    return sayNearHandle("the whole line");
  }
  if (direction === "in") {
    const inner = bodyOfMember(members[walkedPart]);
    if (inner) return standIn(inner, 0, nameOf(inner));
    return sayNearHandle(`${members[walkedPart]?.name ?? "this part"} holds nothing further`);
  }
  const next = walkedPart + (direction === "before" ? -1 : 1);
  if (next < 0 || next >= members.length) return sayNearHandle(direction === "before" ? "the first here" : "the last here");
  return selectPart(here, members, next);
}

/** A quick flick on a body, from where it started and which way it went (compass.ts reads it). */
export function flickBody(region: FactshiftRegion, zone: Zone, dx: number, dy: number, at: { x: number; y: number }): void {
  switch (bodyFlick(zone, dx, dy)) {
    case "sibling-before": return frame(sibling(region, -1), "the body before");
    case "sibling-after": return frame(sibling(region, 1), "the body after");
    case "part-before": return stepPart(region, -1);
    case "part-after": return stepPart(region, 1);
    case "strata-in": return stepStrata(region, 1);
    case "strata-out": return stepStrata(region, -1);
    case "select-parts": {
      const members = membersOf(region);
      setSelection(members);
      return sayNearHandle(`${nameOf(region)} · ${members.length} selected`, { at: regionLandmark(region.id), kind: "body" });
    }
    case "edit-written": {
      // Once the release is done with focus, so the editor keeps it.
      const path = pathOf(region);
      setTimeout(() => renameNode({ id: `${path}:literal`, name: `${region.fold?.word ?? ""}{…}` } as FactshiftSimulationNode, { at }), 0);
      return undefined;
    }
    case "frame-in": return frame(firstChild(region), firstChild(region) ? "in one level" : `${nameOf(region)} holds no body`);
    case "frame-out": {
      const up = parent(region);
      if (up) return frame(up, "out one level");
      resetStageView();
      return sayNearHandle("the whole stage");
    }
  }
}

/** Contextual summary of the currently framed AST body (if any), and whether the line holds bodies to enter. */
export function framedBodyState(): { name: string; hasParent: boolean; hasInner: boolean; hasBodies: boolean } {
  const all = bodies();
  const here = all.find(region => region.id === framedRegionId());
  if (!here) {
    return { name: "", hasParent: false, hasInner: false, hasBodies: all.length > 0 };
  }
  return {
    name: here.fold?.word || "body",
    hasParent: Boolean(parent(here)),
    hasInner: Boolean(firstChild(here)),
    hasBodies: all.length > 0,
  };
}

/** A pinch on a body: its geometry when it began, and when. */
export interface BodyPinch {
  region: FactshiftRegion;
  box: { x: number; y: number; width: number; height: number };
  started: number;
}

export function beginBodyPinch(region: FactshiftRegion): BodyPinch {
  return { region, box: { x: region.x, y: region.y, width: region.width, height: region.height }, started: performance.now() };
}

/** Slow: the body grows or shrinks around its middle with the fingers. */
export function moveBodyPinch(pinch: BodyPinch, scale: number): void {
  const { box, region } = pinch;
  const width = Math.max(MIN_W, box.width * scale);
  const height = Math.max(MIN_H, box.height * scale);
  region.x = box.x + (box.width - width) / 2;
  region.y = box.y + (box.height - height) / 2;
  region.width = width;
  region.height = height;
}

/** At the lift: a quick close folds, a quick spread opens, and a slow pinch keeps the size it reached. */
export function endBodyPinch(pinch: BodyPinch, scale: number, endedAt = performance.now()): void {
  const { box, region } = pinch;
  const quick = endedAt - pinch.started < QUICK_MS;
  if (quick && (scale <= QUICK_CLOSE || scale >= QUICK_SPREAD)) {
    Object.assign(region, box);
    const path = pathOf(region);
    const word = region.fold?.word ?? "";
    const folded = Boolean(region.fold?.folded);
    if (scale <= QUICK_CLOSE ? !folded : folded) return foldHeldBody(path, word);
    return sayNearHandle(`${nameOf(region)} is ${folded ? "as written" : "drawn by its parts"} already`);
  }
  if (Math.abs(scale - 1) > 0.02) keepRegion(region);
  else Object.assign(region, box);
}

/**
 * Where a touch starts on a body: within reach of a side edge, or inside.
 * `x` is in canvas units and `scale` is the camera's zoom, since the reach is
 * the hand's, in screen pixels, however near the camera is.
 */
export function zoneOf(region: FactshiftRegion, x: number, scale = 1): Zone {
  if ((x - region.x) * scale <= EDGE_PX) return "left";
  if ((region.x + region.width - x) * scale <= EDGE_PX) return "right";
  return "inside";
}
