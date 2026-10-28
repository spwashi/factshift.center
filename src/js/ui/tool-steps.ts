// With a tool open, the nub steps through it, like a pointing stick through a
// menu. Steps go by where the controls sit, so a tool's submenus (its rows of
// controls) are what ↑ and ↓ move between:
//
//   ↑ ↓   the nearest control above or below; a held slide keeps stepping
//   ← →   along the row; ← past its start steps back out to the nub
//   tap   press the one stepped to (a field takes focus)
//
// With nothing stepped, → is the tool's submit and ← the mode column
// (focal-point.ts). A stepped control is ringed (data-stepped), not focused,
// so stepping onto a field does not raise a phone's keyboard; a press does.

const CONTROLS = 'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])';
const SLIDE_STEP = 32;

let stepped: HTMLElement | null = null;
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

const centerOf = (control: HTMLElement) => {
  const { left, top, width, height } = control.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
};

/**
 * The nearest control that way from the stepped one, or, with none, from the
 * nub itself: the first step goes from where the thumb is. Off the way's line
 * counts double, so a row's neighbor wins over a diagonal.
 */
function neighbor(way: Way, from: HTMLElement | null = current()): HTMLElement | undefined {
  const controls = toolControls();
  if (!controls.length) return undefined;
  const origin = from ?? document.querySelector<HTMLElement>('#tool-lens');
  if (!origin) return undefined;
  const at = centerOf(origin);
  let best: HTMLElement | undefined;
  let bestScore = Infinity;
  for (const control of controls) {
    if (control === from) continue;
    const { x, y } = centerOf(control);
    const along = way === 'down' ? y - at.y : way === 'up' ? at.y - y : way === 'right' ? x - at.x : at.x - x;
    const across = way === 'down' || way === 'up' ? Math.abs(x - at.x) : Math.abs(y - at.y);
    if (along <= 4) continue;
    const score = along + across * 2;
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
  if (next) mark(next);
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

/** Press the stepped control; false when none is stepped. */
export function pressStepped(): boolean {
  const control = current();
  if (!control) return false;
  if (control.matches('input:not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]), textarea, select')) {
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
  return true;
}
