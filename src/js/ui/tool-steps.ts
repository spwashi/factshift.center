// With a tool open, the nub steps through it, like a pointing stick through a
// menu. Steps go by where the controls sit, so a tool's submenus (its rows of
// controls) are what ↑ and ↓ move between:
//
//   ↑ ↓   the row above or below, at the control nearest the column the
//         steps began in (as a text cursor keeps its column); a held slide
//         keeps stepping
//   ← →   along the row, crawling past its end onto the next row and past
//         its start onto the row above; ← from the first control steps out
//   tap   press the one stepped to (a field takes focus); with none, enter
//         the tool at the control nearest the nub (a field takes focus)
//
// With nothing stepped, → is the tool's submit and ← the mode column
// (focal-point.ts). A stepped control is ringed (data-stepped), not focused,
// so stepping onto a field does not raise a phone's keyboard; a press does.

const CONTROLS = 'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])';
const SLIDE_STEP = 32;

let stepped: HTMLElement | null = null;
// The column vertical steps keep: set by a step along a row or into the tool.
let column: number | null = null;
// A slide in progress: where it began, the steps taken, and what was stepped
// before it (a slide taken back returns there).
let slide: { anchorY: number; from: number; before: HTMLElement | null } | null = null;

function openPanel(): HTMLElement | null {
  const mode = document.body.dataset.mode;
  const panel = mode ? document.querySelector<HTMLElement>(`[data-mode-panel="${mode}"]`) : null;
  return panel && panel.getClientRects().length ? panel : null;
}

/** The open tool's controls, in reading order, that a hand could use now. */
export function toolControls(): HTMLElement[] {
  const panel = openPanel();
  if (!panel) return [];
  return [...panel.querySelectorAll<HTMLElement>(CONTROLS)].filter(control =>
    control.getClientRects().length && !(control as HTMLButtonElement).disabled && !control.closest('[hidden]'));
}

export const isToolOpen = (): boolean => Boolean(openPanel());

function current(): HTMLElement | null {
  if (stepped && !toolControls().includes(stepped)) mark(null);
  return stepped;
}

function mark(control: HTMLElement | null): void {
  stepped?.removeAttribute('data-stepped');
  stepped = control;
  if (control) {
    control.setAttribute('data-stepped', '');
    control.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}

/** What a control is called, for the compass and the swipe's name. */
const labelOf = (control: HTMLElement | undefined): string =>
  !control ? '' : (control.getAttribute('aria-label') || control.title || control.textContent?.trim()
    || (control as HTMLInputElement).placeholder || control.tagName.toLowerCase()).slice(0, 24);

export type Way = 'up' | 'down' | 'left' | 'right';

/** The controls in rows (their centers within half a control's height), top to bottom, each left to right. */
function rowsOf(controls: HTMLElement[]): HTMLElement[][] {
  const rows: Array<{ y: number; controls: HTMLElement[] }> = [];
  for (const control of [...controls].sort((a, b) => centerOf(a).y - centerOf(b).y)) {
    const { y } = centerOf(control);
    const tolerance = control.getBoundingClientRect().height / 2;
    const row = rows.find(each => Math.abs(each.y - y) <= tolerance);
    if (row) row.controls.push(control);
    else rows.push({ y, controls: [control] });
  }
  return rows.map(row => row.controls.sort((a, b) => centerOf(a).x - centerOf(b).x));
}

/** Along the rows: the next control in reading order (or the previous), crawling onto the next row. */
function crawl(from: HTMLElement, way: 'left' | 'right'): HTMLElement | undefined {
  const order = rowsOf(toolControls()).flat();
  const at = order.indexOf(from);
  return at < 0 ? undefined : order[at + (way === 'right' ? 1 : -1)];
}

const centerOf = (control: HTMLElement) => {
  const { left, top, width, height } = control.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
};

/**
 * The control that way from the stepped one, or, with none, from the nub
 * itself: the first step goes from where the thumb is. Along a row it
 * crawls; up and down it goes a row at a time, to the control nearest the
 * kept column.
 */
function neighbor(way: Way, from: HTMLElement | null = current()): HTMLElement | undefined {
  const controls = toolControls();
  if (!controls.length) return undefined;
  if (from && (way === 'left' || way === 'right')) return crawl(from, way);
  const origin = from ?? document.querySelector<HTMLElement>('#tool-lens');
  if (!origin) return undefined;
  const at = centerOf(origin);
  if (way === 'up' || way === 'down') {
    const rows = rowsOf(controls);
    const index = from ? rows.findIndex(row => row.includes(from)) : -1;
    const target = from
      ? rows[index + (way === 'down' ? 1 : -1)]
      : (way === 'up' ? [...rows].reverse().find(row => centerOf(row[0]).y < at.y) : rows.find(row => centerOf(row[0]).y > at.y));
    if (!target) return undefined;
    const x = column ?? at.x;
    return target.reduce((best, control) => (Math.abs(centerOf(control).x - x) < Math.abs(centerOf(best).x - x) ? control : best));
  }
  // Sideways from the nub: the nearest control that way, off its line counting double.
  let best: HTMLElement | undefined;
  let bestScore = Infinity;
  for (const control of controls) {
    const { x, y } = centerOf(control);
    const along = way === 'right' ? x - at.x : at.x - x;
    if (along <= 4) continue;
    const score = along + Math.abs(y - at.y) * 2;
    if (score < bestScore) {
      bestScore = score;
      best = control;
    }
  }
  return best;
}

/** The name of a step, for the swipe that would take it; empty when none. */
export const stepName = (way: Way): string => labelOf(neighbor(way));

/** Step that way; false when there is nothing there. */
export function stepTool(way: Way): boolean {
  const next = neighbor(way);
  if (next) {
    // A step along a row (or the first step in) sets the column; up and down keep it.
    if (way === 'left' || way === 'right' || column === null) column = centerOf(next).x;
    mark(next);
  }
  return Boolean(next);
}

/** Follow a held slide up or down: one more step for each stretch of the finger. */
export function slideTool(event: PointerEvent | null, way: 'up' | 'down'): void {
  if (!event) {
    if (slide) mark(slide.before);
    slide = null;
    return;
  }
  if (!slide) {
    slide = { anchorY: event.clientY, from: 1, before: current() };
    stepTool(way);
    return;
  }
  const travelled = (way === 'down' ? 1 : -1) * (event.clientY - slide.anchorY);
  const steps = 1 + Math.max(0, Math.round(travelled / SLIDE_STEP));
  while (slide.from < steps && stepTool(way)) slide.from += 1;
}

/** Let go of a slide: the control it reached stays stepped. */
export function endSlide(): void {
  slide = null;
}

const isField = (control: HTMLElement) =>
  control.matches('input:not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]), textarea, select');

/** How far a point is from a control's box (zero inside it). */
function reachTo(control: HTMLElement, x: number, y: number): number {
  const { left, top, right, bottom } = control.getBoundingClientRect();
  return Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));
}

/**
 * Enter the open tool at the control nearest the nub: a field takes focus (a
 * tap on Spw's nub primes its prompt), anything else is stepped to. False
 * when there is nothing to enter.
 */
export function enterTool(): boolean {
  const nub = document.querySelector<HTMLElement>('#tool-lens');
  const controls = toolControls();
  if (!nub || !controls.length) return false;
  const { x, y } = centerOf(nub);
  const nearest = controls.reduce((best, control) => (reachTo(control, x, y) < reachTo(best, x, y) ? control : best));
  if (isField(nearest)) {
    mark(null);
    nearest.focus({ preventScroll: true });
  } else {
    mark(nearest);
    column = centerOf(nearest).x;
  }
  return true;
}

/** Press the stepped control; false when none is stepped. */
export function pressStepped(): boolean {
  const control = current();
  if (!control) return false;
  if (isField(control)) {
    control.focus({ preventScroll: true });
  } else {
    control.click();
  }
  return true;
}

export const hasStepped = (): boolean => Boolean(current());
export const steppedName = (): string => labelOf(current() ?? undefined);

/** Step back out of the tool to the nub; false when nothing was stepped. */
export function stepOut(): boolean {
  if (!current()) return false;
  mark(null);
  column = null;
  return true;
}
