// With a tool open, the nub steps through it, like a pointing stick through a
// menu. The steps go in levels, the way a hand reads the tools: the tool menu
// (the column of tools), a tool's cards (its submenus: lore, motion, make,
// keep…), and a card's controls. → and a tap go in a level; ← comes back out:
//
//   tool menu  ↑ ↓ the tools; a tap opens the stepped one, at its first
//              card; → takes what it has primed, without opening it
//              (tool-primed.ts); ← lets the menu go
//   card       ↑ ↓ the cards; → or tap enters one at its field, else its
//              first control;
//              ← the tool menu, at this tool
//   control    ↑ ↓ the row above or below, at the control nearest the column
//              the steps began in (as a text cursor keeps its column), on into
//              the next card; ← → along the row, crawling onto the next row;
//              ← from a card's first control steps out to the card
//              tap presses (a field takes focus)
//
// A tool without cards (Spw, map…) is one card: ← from its first control is
// the tool menu. With nothing stepped, ← is the tool menu (a slide along the
// column chooses, focal-point.ts), ↑ ↓ step in at the card (or row) nearest
// the nub that way, a tap enters at the control nearest the nub, and → is the
// tool's submit. A held slide keeps stepping, at any level. A stepped thing is
// ringed (data-stepped), not focused, so stepping onto a field does not raise
// a phone's keyboard; a press does.

import { MAIN_MENU_OPTION } from '../util/toggle-interface-depth';
import { isFoldedCard, unfoldCard } from "./card-folds";
import { syncFocalActions } from './focal-actions';
import { sayNearHandle } from './handle-said';
import { formatStepExpression } from './interaction-tree';

const CONTROLS = 'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])';
const SLIDE_STEP = 32;

type Level = 'menu' | 'card' | 'control';

/** What a level change asks of the page: focal-point.ts owns the menu and the modes. */
type Hooks = {
  openMenu: () => void
  closeMenu: () => void
  openTool: (mode: string) => void
  /** What a tool has primed, by name, and taking it (tool-primed.ts). */
  primed: (mode: string) => string
  perform: (mode: string) => void
};
let hooks: Hooks | null = null;
export function initToolSteps(given: Hooks): void {
  hooks = given;
}

let stepped: HTMLElement | null = null;
let level: Level | null = null;
// The column vertical steps keep: set by a step along a row or into a card.
let column: number | null = null;
// A slide in progress: where it began, the steps taken, and what was stepped
// before it (a slide taken back returns there).
let slide: { anchorY: number; from: number; before: HTMLElement | null; level: Level | null } | null = null;

const shown = (element: Element) => element.getClientRects().length > 0;
const isField = (control: HTMLElement) =>
  control.matches('input:not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]), textarea, select');

const centerOf = (element: HTMLElement) => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
};

/** In reading order: top to bottom, then left to right. */
const reading = (a: HTMLElement, b: HTMLElement) => {
  const [ra, rb] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
  return Math.abs(ra.top - rb.top) > 4 ? ra.top - rb.top : ra.left - rb.left;
};

function openPanel(): HTMLElement | null {
  const mode = document.body.dataset.mode;
  const panel = mode ? document.querySelector<HTMLElement>(`[data-mode-panel="${mode}"]`) : null;
  return panel && shown(panel) ? panel : null;
}

function controlsIn(host: HTMLElement): HTMLElement[] {
  return [...host.querySelectorAll<HTMLElement>(CONTROLS)].filter(control =>
    shown(control) && !(control as HTMLButtonElement).disabled && !control.closest('[hidden]'));
}

/** The open tool's controls, in reading order, that a hand could use now. */
export function toolControls(): HTMLElement[] {
  const panel = openPanel();
  return panel ? controlsIn(panel) : [];
}

export const isToolOpen = (): boolean => Boolean(openPanel());

/** The open tool's cards in reading order; a tool with fewer than two is its own one card. */
function cards(): HTMLElement[] {
  const panel = openPanel();
  if (!panel) return [];
  // A folded card (card-folds.ts) is still a card: stepping into it unfolds it.
  const found = [...panel.querySelectorAll<HTMLElement>('.card')].filter(card => shown(card) && (controlsIn(card).length || isFoldedCard(card)));
  return found.length > 1 ? found.sort(reading) : [panel];
}
const hasCards = () => cards().length > 1;
const cardOf = (control: HTMLElement) => cards().find(card => card.contains(control)) ?? null;

/** The tool menu's squares, top to bottom, while its column is out. */
function menuItems(): HTMLElement[] {
  if (document.body.dataset.interfaceDepth !== MAIN_MENU_OPTION) return [];
  return [...document.querySelectorAll<HTMLElement>('#mode-menu li[data-mode-action] > button')]
    .filter(shown)
    .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
}
const modeOf = (item: HTMLElement) => item.closest<HTMLElement>('[data-mode-action]')?.dataset.modeAction ?? '';

/** The stepped thing, if it is still there at its level. */
function current(): HTMLElement | null {
  if (!stepped) return null;
  const there = level === 'menu' ? menuItems() : level === 'card' ? cards() : toolControls();
  if (!there.includes(stepped)) mark(null, null);
  return stepped;
}

function stepSiblings(element: HTMLElement, at: Level): { index?: number; count?: number; expr: string } {
  const mode = document.body.dataset.mode || '';
  if (at === 'menu') {
    const items = [...document.querySelectorAll<HTMLElement>('#mode-menu li[data-mode-action] > button')].filter(shown);
    const menuItem = element.closest<HTMLElement>('[data-mode-action]')?.dataset.modeAction || labelOf(element);
    return {
      index: items.indexOf(element),
      count: items.length,
      expr: formatStepExpression({ level: 1, mode, menuItem, index: items.indexOf(element), count: items.length }),
    };
  }
  if (at === 'card') {
    const cards = [...(element.parentElement?.querySelectorAll<HTMLElement>(':scope > .card') ?? [])].filter(shown);
    const idx = cards.indexOf(element);
    return {
      index: idx,
      count: cards.length,
      expr: formatStepExpression({ level: 2, mode, card: labelOf(element), index: idx >= 0 ? idx : undefined, count: cards.length }),
    };
  }
  const cardEl = element.closest<HTMLElement>('.card');
  const scope = cardEl ?? element.closest<HTMLElement>('[data-mode-window]') ?? element.parentElement;
  const controls = [...(scope?.querySelectorAll<HTMLElement>(CONTROLS) ?? [])].filter(shown);
  const idx = controls.indexOf(element);
  return {
    index: idx,
    count: controls.length,
    expr: formatStepExpression({
      level: 3,
      mode,
      card: cardEl ? labelOf(cardEl) : undefined,
      control: labelOf(element),
      index: idx >= 0 ? idx : undefined,
      count: controls.length,
    }),
  };
}

function mark(element: HTMLElement | null, at: Level | null): void {
  stepped?.removeAttribute('data-stepped');
  stepped = element;
  level = element ? at : null;
  const lens = document.getElementById('tool-lens');
  if (element && at) {
    element.setAttribute('data-stepped', at);
    element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const { expr } = stepSiblings(element, at);
    if (lens) {
      lens.dataset.stepExpr = expr;
      lens.setAttribute('aria-label', `Stepping ${expr}. Up or down between siblings, right enters, left backs out.`);
    }
    sayNearHandle(expr);
  } else if (lens) {
    delete lens.dataset.stepExpr;
    syncFocalActions();
  }
}

/** What a control is called, whole: an edge rail shortens it with an ellipsis. */
const nameOf = (element: HTMLElement | null | undefined): string => {
  if (!element) return '';
  if (element.classList.contains('card')) return element.querySelector('.card-header')?.firstChild?.textContent?.trim() ?? 'card';
  return (element.getAttribute('aria-label') || element.title || element.textContent?.trim()
    || (element as HTMLInputElement).placeholder || element.tagName.toLowerCase()).replace(/\s+/g, ' ');
};

/** What a control is called, for the compass and the swipe's name. */
const labelOf = (element: HTMLElement | null | undefined): string => nameOf(element).slice(0, 24);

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

/** Every row of the tool, card by card: a row never mixes two cards. */
const toolRows = (): HTMLElement[][] => cards().flatMap(card => rowsOf(controlsIn(card)));

const nearestTo = (x: number, among: HTMLElement[]) =>
  among.reduce((best, each) => (Math.abs(centerOf(each).x - x) < Math.abs(centerOf(best).x - x) ? each : best));

/**
 * Where a step goes: the thing, its level, and what the page does first (a
 * menu or a tool opening); or, with act, something done where the step is,
 * which stays stepped.
 */
type Step = { to: HTMLElement | null; level: Level | null; name?: string; first?: () => void; act?: () => void };

/** A step into the tool that opens: at its first card, or its first control when it has none. */
function intoTool(mode: string): Step {
  return {
    to: null,
    level: null,
    name: mode,
    first: () => {
      hooks?.openTool(mode);
      const [card] = cards();
      if (!card) return;
      if (hasCards()) mark(card, 'card');
      else enterCard(card);
    },
  };
}

/** Out to the tool menu, at the open tool's square. */
function outToMenu(): Step {
  return {
    to: null,
    level: null,
    name: 'tool menu',
    first: () => {
      hooks?.openMenu();
      const open = document.body.dataset.mode || '';
      const items = menuItems();
      const item = items.find(each => modeOf(each) === open) ?? items[items.length - 1];
      if (item) mark(item, 'menu');
    },
  };
}

/** Into a card: at its field when it has one (Spw's prompt, the names to add), else its first control. */
function enterCard(card: HTMLElement): void {
  unfoldCard(card);
  const order = rowsOf(controlsIn(card)).flat();
  const first = order.find(isField) ?? order[0];
  if (!first) return;
  column = centerOf(first).x;
  mark(first, 'control');
}

/** From the nub, nothing stepped: the card (or row) nearest it that way. */
function fromNub(way: Way): Step | null {
  const nub = document.querySelector<HTMLElement>('#tool-lens');
  if (!nub) return null;
  const at = centerOf(nub);
  if (!openPanel()) {
    // The column is out and the tool behind it: ↑ ↓ step into the column.
    const items = menuItems();
    if (!items.length || way === 'left' || way === 'right') return null;
    const open = items.find(each => modeOf(each) === document.body.dataset.mode);
    return { to: open ?? items[way === 'up' ? items.length - 1 : 0], level: 'menu' };
  }
  if (way === 'up' || way === 'down') {
    const above = (element: HTMLElement) => centerOf(element).y < at.y;
    if (hasCards()) {
      const list = cards();
      const card = way === 'up' ? [...list].reverse().find(above) ?? list[list.length - 1] : list.find(each => !above(each)) ?? list[0];
      return { to: card, level: 'card' };
    }
    const rows = toolRows();
    const row = way === 'up' ? [...rows].reverse().find(each => above(each[0])) : rows.find(each => !above(each[0]));
    return row ? { to: nearestTo(at.x, row), level: 'control' } : null;
  }
  // Sideways from the nub: the nearest control that way, off its line counting double.
  let best: HTMLElement | undefined;
  let bestScore = Infinity;
  for (const control of toolControls()) {
    const { x, y } = centerOf(control);
    const along = way === 'right' ? x - at.x : at.x - x;
    if (along <= 4) continue;
    const score = along + Math.abs(y - at.y) * 2;
    if (score < bestScore) {
      bestScore = score;
      best = control;
    }
  }
  return best ? { to: best, level: 'control' } : null;
}

/** The step that way from the stepped thing (or from the nub); null when there is none. */
function neighbor(way: Way): Step | null {
  const from = current();
  if (!from) return fromNub(way);
  if (level === 'menu') {
    const items = menuItems();
    const at = items.indexOf(from);
    if (way === 'up' || way === 'down') {
      const to = items[at + (way === 'down' ? 1 : -1)];
      return to ? { to, level: 'menu' } : null;
    }
    if (way === 'right') {
      const mode = modeOf(from);
      return { to: from, level: 'menu', name: hooks?.primed(mode) ?? '', act: () => hooks?.perform(mode) };
    }
    return { to: null, level: null, name: 'close menu', first: () => hooks?.closeMenu() };
  }
  if (level === 'card') {
    const list = cards();
    const at = list.indexOf(from);
    if (way === 'up' || way === 'down') {
      const to = list[at + (way === 'down' ? 1 : -1)];
      return to ? { to, level: 'card' } : null;
    }
    if (way === 'right') return { to: null, level: null, name: `into ${labelOf(from)}`, first: () => enterCard(from) };
    return outToMenu();
  }
  // A control.
  const rows = toolRows();
  if (way === 'left' || way === 'right') {
    const order = rows.flat();
    const at = order.indexOf(from);
    const card = cardOf(from);
    // ← from a card's first control steps out a level: to the card, or, in a
    // tool of one card, to the tool menu.
    if (way === 'left' && card && controlsIn(card).length && rowsOf(controlsIn(card)).flat()[0] === from) {
      return hasCards() ? { to: card, level: 'card' } : outToMenu();
    }
    const to = order[at + (way === 'right' ? 1 : -1)];
    return to ? { to, level: 'control' } : null;
  }
  const index = rows.findIndex(row => row.includes(from));
  const row = rows[index + (way === 'down' ? 1 : -1)];
  return row ? { to: nearestTo(column ?? centerOf(from).x, row), level: 'control' } : null;
}

/** The name of a step, for the swipe that would take it; empty when none. */
export function stepName(way: Way): string {
  const step = neighbor(way);
  return step ? step.name ?? labelOf(step.to) : '';
}

/** Step that way; false when there is nothing there. */
export function stepTool(way: Way): boolean {
  const step = neighbor(way);
  if (!step) return false;
  if (step.act) {
    step.act();
    return true;
  }
  if (step.first) {
    mark(null, null);
    step.first();
    return true;
  }
  if (step.to && step.level === 'control' && (way === 'left' || way === 'right' || column === null)) {
    // A step along a row (or the first step in) sets the column; up and down keep it.
    column = centerOf(step.to).x;
  }
  mark(step.to, step.level);
  return true;
}

/** Follow a held slide up or down cleanly in both directions along the step list. */
export function slideTool(event: PointerEvent | null, way: 'up' | 'down'): void {
  if (!event) {
    if (slide) mark(slide.before, slide.level);
    slide = null;
    return;
  }
  if (!slide) {
    slide = { anchorY: event.clientY, from: 1, before: current(), level };
    stepTool(way);
    return;
  }
  const travelled = (way === 'down' ? 1 : -1) * (event.clientY - slide.anchorY);
  const target = 1 + Math.max(0, Math.round(travelled / SLIDE_STEP));
  const back: 'up' | 'down' = way === 'down' ? 'up' : 'down';
  while (slide.from < target && stepTool(way)) slide.from += 1;
  while (slide.from > target && stepTool(back)) slide.from -= 1;
}

/** Let go of a slide: what it reached stays stepped. */
export function endSlide(): void {
  slide = null;
}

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
    mark(null, null);
    nearest.focus({ preventScroll: true });
  } else {
    mark(nearest, 'control');
    column = centerOf(nearest).x;
  }
  return true;
}

/** Open a tool, the menus put away, without stepping into it. */
export function showTool(mode: string): void {
  hooks?.openTool(mode);
}

/** Open a tool and step in, at its first card (or its first control, without cards). */
export function openToolAt(mode: string): void {
  mark(null, null);
  intoTool(mode).first?.();
}

/** The stepped thing's press: a tool opens, a card is entered, a control is pressed (a field takes focus). False when none is stepped. */
export function pressStepped(): boolean {
  const element = current();
  if (!element) return false;
  if (level === 'menu') {
    openToolAt(modeOf(element));
    return true;
  }
  if (level === 'card') {
    enterCard(element);
    return true;
  }
  if (isField(element)) element.focus({ preventScroll: true });
  else element.click();
  return true;
}

export const hasStepped = (): boolean => Boolean(current());
/** Whether ↑ ↓ step (something is stepped, a tool is open, or the column is out) rather than doing the lens's own moves. */
export const canStep = (): boolean => Boolean(current()) || isToolOpen() || menuItems().length > 0;
export const steppedName = (): string => labelOf(current());

/** Step to the tool menu, at the open tool's square (a ← that lit no tool). */
export function stepToMenu(): void {
  const step = outToMenu();
  mark(null, null);
  step.first?.();
}

/** Step back out to the nub; false when nothing was stepped. */
export function stepOut(): boolean {
  if (!current()) return false;
  mark(null, null);
  column = null;
  return true;
}

/** One card of the open tool, as an edge rail reads it: its name, its controls in reading order, and where the hand is. */
export interface RailCard {
  name: string;
  /** The hand is in this card: the card is stepped, or one of its controls is. */
  current: boolean;
  controls: string[];
  /** The stepped control's place among `controls`, or -1. */
  currentControl: number;
}

const readingOrder = (card: HTMLElement): HTMLElement[] => rowsOf(controlsIn(card)).flat();

/**
 * The open tool's cards for the edge rails, in the order ↑ ↓ walks them. A tool
 * without cards is one card, named for the tool, so the rails and the nub agree
 * on what a card is.
 */
export function railCards(): RailCard[] {
  const list = cards();
  if (!list.length) return [];
  const here = current();
  const inCard = here ? (level === 'card' ? here : cardOf(here)) : null;
  const mode = document.body.dataset.mode || 'tool';
  return list.map(card => {
    const order = readingOrder(card);
    return {
      name: hasCards() ? nameOf(card) : mode,
      current: card === inCard,
      controls: order.map(nameOf),
      currentControl: here && level === 'control' ? order.indexOf(here) : -1,
    };
  });
}

/** Step to the open tool's card at `index`, as ↑ ↓ would; false when the tool has no such card. */
export function stepToCard(index: number): boolean {
  if (!hasCards()) return false;
  const card = cards()[index];
  if (!card) return false;
  column = null;
  mark(card, 'card');
  return true;
}

/**
 * Press the control at `index` in the card at `cardIndex` and leave it
 * stepped, as a tap would. A field is stepped, not pressed, so a scrub never
 * raises a phone's keyboard. Returns the control's name, or '' when it is gone.
 */
export function pressControlAt(cardIndex: number, index: number): string {
  const card = cards()[cardIndex];
  unfoldCard(card);
  const control = card ? readingOrder(card)[index] : undefined;
  if (!control) return '';
  column = centerOf(control).x;
  mark(control, 'control');
  if (!isField(control)) control.click();
  return labelOf(control);
}
