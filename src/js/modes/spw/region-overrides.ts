// A container a hand has moved or resized keeps that place and size. The
// line's layout reads it here every time it lays the line out
// (line-anatomy.ts), so the container's parts settle inside it where it now
// is, and an edit to the line leaves it as the hand left it.
//
// It is kept by the line's word and the container's place in the line
// (home: anatomy:definition), so an edit that keeps the word keeps it and
// another line starts from the layout's own; this browser keeps it between
// visits. Two taps on the container's corner put it back (region-rects.ts).
import { getHeldLine } from './held-line';
import { projectLineAnatomy, readLineSlots } from './line-anatomy';
import { reinitSpwashi } from '../../spwashi/simulation-state';
import type { FactshiftRegion } from '../../../ts/types/global';

type Rect = Pick<FactshiftRegion, 'x' | 'y' | 'width' | 'height'>;

const KEY = 'factshift.regions';

let kept: Record<string, Rect> | null = null;

function read(): Record<string, Rect> {
  if (kept) return kept;
  try {
    kept = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Rect>;
  } catch {
    kept = {};
  }
  return kept;
}

function write(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(read()));
  } catch {
    // A private window keeps nothing; the size holds for this visit.
  }
}

/** The held line's word. A layout asks for it once a container, so a line is read for it once. */
let said = { line: '', word: '' };
function heldWord(): string {
  const line = getHeldLine();
  if (said.line !== line) said = { line, word: readLineSlots(line).word || line };
  return said.word;
}

/** A container's key: the held line's word, and its place in the line. */
const keyOf = (id: string) => `${heldWord()}|${id}`;

export const keptRegion = (id: string): Rect | undefined => read()[keyOf(id)];

function relayout(): void {
  const line = getHeldLine();
  if (!line) return;
  projectLineAnatomy(line);
  reinitSpwashi();
}

/** Keep a container where a hand left it, and lay the line out again around it. */
export function keepRegion(region: FactshiftRegion): void {
  if (!region.id.startsWith('anatomy')) return;
  read()[keyOf(region.id)] = { x: region.x, y: region.y, width: region.width, height: region.height };
  write();
  relayout();
}

/** Put a container back where the layout places it. */
export function forgetRegion(region: FactshiftRegion): void {
  if (!region.id.startsWith('anatomy')) return;
  delete read()[keyOf(region.id)];
  write();
  relayout();
}
