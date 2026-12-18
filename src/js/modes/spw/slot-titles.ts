// How a line's ( ) and < > are titled in their bands (line-anatomy.ts), apart
// from the canvas so the measures can be checked alone.
//
// A scene or a concept says what it is in a phrase, (workbench and site) or
// <what agents can read without guessing>, so its title wraps within its
// band's share of the line rather than being cut at a title's width: a scene
// over two lines, a concept, read as the way on, over three. Its band grows a
// line's height for each line it takes, so the title stays inside it.

// A title's wrap, as title-lines.ts takes it: characters a line, and lines in all.
export interface SlotWrap {
  chars: number;
  lines: number;
}

// text.ts's size for a scene's and a concept's title, a monospace
// character's width in ems, and a wrapped title's next line in ems.
export const SLOT_TITLE = 12;
const CHAR = 0.6;
const LINE_H = 1.2;
const SLOT_LINES = { scene: 2, concept: 3 } as const;
// No band is narrower than this many characters a line, so a phrase wraps
// at words rather than at every other word.
const MIN_CHARS = 12;

/** How a scene's or a concept's title wraps in a band this many pixels across (title-lines.ts draws it). */
export const slotWrap = (slot: "scene" | "concept", across: number): SlotWrap => ({
  chars: Math.max(MIN_CHARS, Math.floor((across * 0.9) / (SLOT_TITLE * CHAR))),
  lines: SLOT_LINES[slot],
});

/** How much taller a slot's band is for a title of this many lines than for one. */
export const slotTitleExtra = (lines: number): number => Math.max(0, lines - 1) * SLOT_TITLE * LINE_H;

// A ( ) band is titled "( )" in its top left corner (region-rects.ts: 6px in,
// 11px type). On a narrow line (a joined side, a phone's cell) half the line
// leaves the scene's circle under that title, so the band widens about its
// center until the title clears the circle, as far as the line allows.
const REGION_TITLE_ROOM = 6 + 3 * 11 * CHAR + 4;

/** A ( ) band's share of a line `width` across, widened so its "( )" title clears a circle of radius `r`. */
export function roomForSceneTitle(share: { x: number; w: number }, width: number, r: number): { x: number; w: number } {
  if (width <= 0) return share;
  const center = share.x + share.w / 2;
  const needed = (2 * r + 2 * REGION_TITLE_ROOM) / width;
  const w = Math.min(Math.max(share.w, needed), 2 * Math.min(center, 1 - center));
  return w <= share.w ? share : { x: center - w / 2, w };
}
