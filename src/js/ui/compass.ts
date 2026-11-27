// The canvas's compass: what a direction means on the reading plane, the
// frame and the bodies of the held line. Each direction means the same thing
// on every reading surface. A surface chooses which acts it offers, but it
// never turns a direction around.
//
//   breadth  ← →  the content follows the finger, as on a page: rightward
//                 brings what came before (the part, the body, the line, the
//                 concept), leftward what comes after
//   depth    ↑ ↓  as a scroll moves a page: up goes in and toward more of it
//                 (a nested body, the next stratum, the parts), down comes out
//                 and toward less (the parent, the line as written, the whole)
//
// A diagonal carries both halves. Its vertical half keeps depth's sign, so
// ↗ and ↖ lean in and ↙ and ↘ lean out. The keyboard follows a scroll too:
// ↓ and Shift+↓ go in, ↑ and Shift+↑ come out (frame-context.ts,
// walkBodies in body-gestures.ts).
//
// Out of scope: chrome handles keep their own verbs (gestures.ts: the handle,
// the lens, a tile), and a radial picker (the canvas ring) places choices
// around the finger rather than reading a direction.

/** Eight sectors of 45°, counted from → toward ↑: 0 →, 1 ↗, 2 ↑, 3 ↖, ±4 ←, −1 ↘, −2 ↓, −3 ↙. */
export function sectorOf(dx: number, dy: number): number {
  const angle = (Math.atan2(-dy, dx) * 180) / Math.PI;
  const sector = Math.round(angle / 45);
  // A level move gives atan2 a −0; both ends of ← are one sector.
  return sector === -4 ? 4 : sector || 0;
}

/** Depth from a screen move: a finger going up goes in. */
export const depthOf = (dy: number): "in" | "out" => (dy < 0 ? "in" : "out");

/** Breadth from a screen move: a finger going right brings what came before. */
export const breadthOf = (dx: number): "before" | "after" => (dx > 0 ? "before" : "after");

export type BodyZone = "left" | "right" | "inside";

/** What a quick flick on a held line's body does. */
export type BodyAct =
  | "sibling-before"
  | "sibling-after"
  | "part-before"
  | "part-after"
  | "strata-in"
  | "strata-out"
  | "select-parts"
  | "edit-written"
  | "frame-in"
  | "frame-out";

/**
 * A flick on a body, read by the compass. From a side edge inward is breadth
 * between bodies (the opener's side brings the one before). Inside, ← → step
 * the parts, ↑ ↓ step the strata, ↗ ↙ frame in and out a level, ↖ takes the
 * parts in hand (the selection), and ↘ sets the body down as written, to edit.
 */
export function bodyFlick(zone: BodyZone, dx: number, dy: number): BodyAct {
  const across = Math.abs(dx) > Math.abs(dy);
  if (zone === "left" && dx > 0 && across) return "sibling-before";
  if (zone === "right" && dx < 0 && across) return "sibling-after";
  switch (sectorOf(dx, dy)) {
    case 0: return "part-before";
    case 4: return "part-after";
    case 2: return "strata-in";
    case -2: return "strata-out";
    case 1: return "frame-in";
    case -3: return "frame-out";
    case 3: return "select-parts";
    default: return "edit-written";
  }
}
