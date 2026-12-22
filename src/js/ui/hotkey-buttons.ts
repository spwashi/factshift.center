import { getHeldLine, onHeldLine } from "../modes/spw/held-line";
import { onSelectionChange } from "../simulation/selection";
import { parse } from "../vendor/spw-reader/reader.min.js";
import {toggleHotkeyMenu} from "../init/hotkeys/handlers/toggle-hotkey-menu";
import {acknowledgeSpwashiLonging} from "../spwashi/callbacks";
import { getSpwashiKeystrokeOptions } from "../spwashi/ui";
import { clearKeystrokeStates, refreshKeystrokeStates, registerKeystrokeState, setKeystrokeRerender } from "./keystroke-states";
import { computeSlideDelta, formatSpwReceipt, inferHotkeySpec } from "./interaction-tree";
import { HOTKEY_OPTION } from "../util/toggle-interface-depth";
import { recordActivation } from "./activation-trail";
import type { FactshiftKeystrokeOption } from "../../ts/types/global";

const titleOf = (title: FactshiftKeystrokeOption['title']): string =>
  (typeof title === 'function' ? title() : title) ?? '';
const categoriesOf = (categories: FactshiftKeystrokeOption['categories']): string[] =>
  (typeof categories === 'function' ? categories() : categories) ?? [];
/** A plain cluster name is a mode. An expression is already written, and is not wrapped again. */
const categoryMark = (name: string): string =>
  /[[\]{}()]/.test(name) || /^[#.=~@&>^!*?]/.test(name) ? name : `[${name}]`;

const CHOICE_KEY = 'factshift.menu.';
const SWIPE_PX = 30;

function readChoice(family: string): string {
  try {
    return localStorage.getItem(CHOICE_KEY + family) ?? '';
  } catch {
    return '';
  }
}

function writeChoice(family: string, key: string): void {
  try {
    localStorage.setItem(CHOICE_KEY + family, key);
  } catch {
    // A private window keeps nothing; the row still turns.
  }
}

/** A verb's lasting key within its family: its shortcut, else its title as first written. */
const keyOf = (option: FactshiftKeystrokeOption, index: number): string =>
  option.shortcut || (typeof option.title === 'string' ? option.title : `verb-${index}`);

/**
 * The [...] menu: one row per family of verbs, the rows gathered under the
 * category they share. A row shows one verb (the one last chosen, while it
 * can act) and a tap does it. A swipe across the button, or ← → on the
 * keyboard, turns the row to another verb. The › at the row's right edge
 * says how many verbs the row holds and opens them all under it, each with
 * its own shortcut, so a family is read at once instead of turned through;
 * a verb pressed there is done, and becomes the one the row shows. One row
 * is open at a time, and closing the menu closes it. A line at the menu's
 * foot says what the last press did. Rows are listed only while a verb in
 * them can act. The list is rebuilt after a press, and focus stays where it
 * was.
 */
type Member = { option: FactshiftKeystrokeOption; key: string };
type Stop = { row: string; part: string; key?: string };

const DIALECT_ACTIONS: Readonly<Record<string, string>> = {
  'Spw.q': '@references',
  'Spw.f': '~>sequence',
  'Spw.p': '~>sequence',
  'Spw.b': '.parts',
  'Spw.t': '^parts',
};
let lastDialectLine = '';
let dialectAction: string | undefined;

/** Ask the current reader which explicitly declared dialect applies to this line. */
function selectionLead(): string | undefined {
  const line = getHeldLine();
  if (line === lastDialectLine) return dialectAction;
  lastDialectLine = line;
  dialectAction = undefined;
  if (!line) return;
  try {
    const parsed = parse(line, { eventPolicy: 'none' });
    if ('dialect' in parsed && typeof parsed.dialect === 'string'
      && 'dialectSource' in parsed && (parsed.dialectSource === 'header' || parsed.dialectSource === 'pragma')) {
      dialectAction = DIALECT_ACTIONS[parsed.dialect];
    }
  } catch {
    // An unfinished line leaves the default action in place.
  }
  return dialectAction;
}

function activeMemberIndex(family: string, members: Member[]): number {
  const chosen = readChoice(family);
  const remembered = members.findIndex(member => member.key === chosen);
  if (remembered >= 0) return remembered;
  const lead = family === 'selection' ? selectionLead() : undefined;
  return lead ? Math.max(0, members.findIndex(member => member.option.spw === lead)) : 0;
}

// The press last made, lit for a moment after the list rebuilds, so a tap
// on a phone is seen to land.
let pressed: { row: string; key: string; at: number } | null = null;
const PRESSED_MS = 700;
// The row whose verbs are all shown, and where focus goes once it is drawn.
let openRow = '';
let focusNext: Stop | null = null;
// What the last press did, said at the menu's foot until the menu closes.
let said = '';
let saidOutput: HTMLOutputElement | null = null;
let trackingContext = false;

function trackMenuContext(): void {
  if (trackingContext) return;
  trackingContext = true;
  let frame = 0;
  const refresh = () => {
    if (frame || document.body.dataset.interfaceDepth !== HOTKEY_OPTION) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (document.body.dataset.interfaceDepth === HOTKEY_OPTION) initHotkeyButtons();
    });
  };
  onSelectionChange(refresh);
  onHeldLine(refresh);
}

/**
 * The rows that lead at this moment: the selection's verbs while there is
 * one, then, while a line is held, how the canvas reads it. Every other row
 * keeps its written place, so the menu stays learnable and only the head moves.
 */
export function momentLead(hasHeldLine: boolean, mode = ''): string[] {
  const reading = hasHeldLine ? ['reading'] : [];
  if (mode === 'spw' || mode === 'query') return [...reading, 'selection'];
  if (mode === 'reflex') return ['selection', 'forces', ...reading];
  return ['selection', ...reading];
}
function byMoment(entries: Array<[string, Member[]]>): Array<[string, Member[]]> {
  const lead = momentLead(Boolean(getHeldLine()), document.body.dataset.mode);
  const rank = (name: string) => (lead.includes(name) ? lead.indexOf(name) : lead.length);
  const ranked = [...entries].sort(([a], [b]) => rank(a) - rank(b));
  // Coalesce rows that share a category label into contiguous clusters while
  // preserving the first-seen order of each cluster (so leading moments stay on top).
  const categoryKey = (members: Member[]) =>
    categoriesOf(members[0]?.option.categories).map(categoryMark).join(' ');
  const clusterOrder: string[] = [];
  const clustered = new Map<string, Array<[string, Member[]]>>();
  for (const entry of ranked) {
    const key = categoryKey(entry[1]);
    if (!clustered.has(key)) {
      clusterOrder.push(key);
      clustered.set(key, []);
    }
    clustered.get(key)!.push(entry);
  }
  return clusterOrder.flatMap(key => clustered.get(key)!);
}

/** The rows a =menu line names, in its order; every row, led by the moment, when none is kept. */
export const MENU_ROWS_KEY = 'factshift.menu.rows';
function ordered(families: Map<string, Member[]>): Array<[string, Member[]]> {
  let names: string[] = [];
  try {
    const kept = JSON.parse(localStorage.getItem(MENU_ROWS_KEY) || '[]');
    if (Array.isArray(kept)) names = kept.filter((name): name is string => typeof name === 'string');
  } catch {
    // Nothing kept, or unreadable: every row, as written.
  }
  if (!names.length) return byMoment([...families]);
  return names.filter(name => families.has(name)).map(name => [name, families.get(name)!] as [string, Member[]]);
}

const stopOf = (element: HTMLElement | null): Stop | null => {
  const row = element?.closest<HTMLElement>('li[data-row]')?.dataset.row;
  return row && element?.dataset.part ? { row, part: element.dataset.part, key: element.dataset.key } : null;
};

function focusStop(list: HTMLElement, stop: Stop): void {
  const row = list.querySelector<HTMLElement>(`li[data-row="${CSS.escape(stop.row)}"]`);
  const exact = stop.key
    ? row?.querySelector<HTMLElement>(`button[data-part="${CSS.escape(stop.part)}"][data-key="${CSS.escape(stop.key)}"]`)
    : null;
  (exact
    ?? row?.querySelector<HTMLElement>(`button[data-part="${CSS.escape(stop.part)}"]`)
    ?? row?.querySelector<HTMLElement>('button[data-part="verb"]')
    ?? list.querySelector<HTMLElement>('button[data-part="verb"]')
    ?? document.getElementById('hotkey-menu-toggle'))
    ?.focus({ preventScroll: true });
}

/** ↑ ↓ walk the verbs in reading order: a row, an open row's verbs, the next row. */
function step(list: HTMLElement, from: HTMLElement, by: number): void {
  const stops = [...list.querySelectorAll<HTMLElement>('button[data-part="verb"], button[data-part="body"]')];
  const here = from.dataset.part === 'turn'
    ? from.closest('li')?.querySelector<HTMLElement>('button[data-part="verb"]') ?? from
    : from;
  const next = stops[stops.indexOf(here) + by];
  next?.focus({ preventScroll: true });
  next?.scrollIntoView({ block: 'nearest' });
}

export interface HotkeyMemberDescriptor {
  family: string;
  key: string;
  label: string;
  spw: string;
  active: boolean;
}

export function hotkeyFamilyMembers(family: string): HotkeyMemberDescriptor[] {
  if (!family) return [];
  const items: Array<{ option: FactshiftKeystrokeOption; key: string }> = [];
  getSpwashiKeystrokeOptions()
    .map(option => option as FactshiftKeystrokeOption)
    .forEach((option, index) => {
      if (!option.callback || !titleOf(option.title)) return;
      if (!(option.when?.() ?? true)) return;
      const optFamily = option.family || keyOf(option, index);
      if (optFamily === family) items.push({ option, key: keyOf(option, index) });
    });
  const activeIndex = activeMemberIndex(family, items);
  return items.map((item, idx) => {
    const label = titleOf(item.option.title);
    const spec = inferHotkeySpec({
      family,
      title: label,
      hasState: Boolean(item.option.state),
      index: idx,
      count: items.length,
      spw: item.option.spw,
    });
    return {
      family,
      key: item.key,
      label,
      spw: spec.expr,
      active: idx === activeIndex,
    };
  });
}

export function focusHotkeyRow(family: string): boolean {
  const row = document.querySelector<HTMLElement>(`#keystroke-options li[data-row="${CSS.escape(family)}"] button[data-part="verb"]`);
  if (!row) return false;
  row.focus();
  row.scrollIntoView({ block: 'nearest' });
  return true;
}

export function triggerHotkeyOption(family: string, key: string): boolean {
  const options = getSpwashiKeystrokeOptions().map(option => option as FactshiftKeystrokeOption);
  let match: FactshiftKeystrokeOption | null = null;
  let matchIndex = 0;
  const familyGroup: Array<{ option: FactshiftKeystrokeOption; key: string }> = [];
  options.forEach((option, index) => {
    if (!option.callback || !titleOf(option.title)) return;
    if (!(option.when?.() ?? true)) return;
    const optFamily = option.family || keyOf(option, index);
    if (optFamily === family) {
      const memberKey = keyOf(option, index);
      familyGroup.push({ option, key: memberKey });
      if (memberKey === key) {
        match = option;
        matchIndex = familyGroup.length - 1;
      }
    }
  });
  if (!match) return false;
  const option = match as FactshiftKeystrokeOption;
  const label = titleOf(option.title);
  writeChoice(family, key);
  const declined = option.callback?.() === 'declined';
  const spec = inferHotkeySpec({
    family,
    title: label,
    hasState: Boolean(option.state),
    index: matchIndex,
    count: familyGroup.length,
    spw: option.spw,
  });
  if (!declined) {
    recordActivation({
      kind: 'hotkey',
      id: `${family}:${key}`,
      family,
      label,
      spw: spec.expr,
    });
  }
  refreshKeystrokeStates();
  if (document.body.dataset.interfaceDepth === HOTKEY_OPTION) {
    focusNext = { row: family, part: 'verb', key };
    initHotkeyButtons();
  }
  return !declined;
}

export function hotkeyContextInfo(): {
  openRow: boolean;
  rowName: string;
  canTurn: boolean;
  rowCount: number;
} {
  const list = document.querySelector<HTMLElement>('#keystroke-options');
  if (!list) return { openRow: false, rowName: '', canTurn: false, rowCount: 0 };
  const rows = [...list.querySelectorAll<HTMLElement>('li[data-row]')];
  const focusedLi = (document.activeElement as Element | null)?.closest<HTMLElement>('li[data-row]') ?? null;
  const openLi = list.querySelector<HTMLElement>('li[data-open]');
  const activeLi = focusedLi ?? openLi ?? rows.find(li => Boolean(li.querySelector('.keystroke-turn:not(.keystroke-turn--none)'))) ?? rows[0] ?? null;
  const rowName = activeLi?.dataset.row ?? '';
  const canTurn = Boolean(activeLi?.querySelector('.keystroke-turn:not(.keystroke-turn--none)'));
  return {
    openRow: Boolean(openRow || openLi),
    rowName,
    canTurn,
    rowCount: rows.length,
  };
}

export function turnHotkeyContextRow(by: -1 | 1): string | null {
  const list = document.querySelector<HTMLElement>('#keystroke-options');
  if (!list) return null;
  const focusedLi = (document.activeElement as Element | null)?.closest<HTMLElement>('li[data-row]') ?? null;
  const openLi = list.querySelector<HTMLElement>('li[data-open]');
  const rows = [...list.querySelectorAll<HTMLElement>('li[data-row]')];
  const targetLi = (focusedLi?.querySelector('.keystroke-turn:not(.keystroke-turn--none)') ? focusedLi : null)
    ?? (openLi?.querySelector('.keystroke-turn:not(.keystroke-turn--none)') ? openLi : null)
    ?? rows.find(li => Boolean(li.querySelector('.keystroke-turn:not(.keystroke-turn--none)')))
    ?? null;
  const verbBtn = targetLi?.querySelector<HTMLButtonElement>('button[data-part="verb"]');
  if (!targetLi || !verbBtn) return null;
  // Re-use arrow key handling so choice persistence, focus restoration, and redraw stay canonical.
  verbBtn.focus({ preventScroll: true });
  verbBtn.dispatchEvent(new KeyboardEvent('keydown', { key: by > 0 ? 'ArrowRight' : 'ArrowLeft', bubbles: true }));
  const updatedRow = document.querySelector<HTMLElement>(`#keystroke-options li[data-row="${CSS.escape(targetLi.dataset.row ?? '')}"] button[data-part="verb"]`);
  return updatedRow?.firstChild?.textContent?.trim() ?? null;
}

export function collapseOpenHotkeyRow(): boolean {
  if (!openRow) return false;
  const family = openRow;
  openRow = '';
  focusNext = { row: family, part: 'verb' };
  initHotkeyButtons();
  return true;
}

export function stepHotkeyMenuFocus(by: 1 | -1): boolean {
  const list = document.querySelector<HTMLElement>('#keystroke-options');
  if (!list) return false;
  const stops = [...list.querySelectorAll<HTMLElement>('button[data-part="verb"], button[data-part="body"]')];
  if (!stops.length) return false;
  const active = document.activeElement instanceof HTMLElement && list.contains(document.activeElement)
    ? document.activeElement
    : null;
  const idx = active ? stops.indexOf(active) : -1;
  const next = idx < 0
    ? stops[by > 0 ? 0 : stops.length - 1]
    : stops[(idx + by + stops.length) % stops.length];
  if (!next) return false;
  next.focus({ preventScroll: true });
  next.scrollIntoView({ block: 'nearest' });
  return true;
}

export function initHotkeyButtons(): void {
  const keystrokeOptions = document.querySelector<HTMLElement>('#keystroke-options');
  if (!keystrokeOptions) {
    acknowledgeSpwashiLonging('wondering about keystroke options');
    return;
  }
  const focused = focusNext
    ?? (keystrokeOptions.contains(document.activeElement) ? stopOf(document.activeElement as HTMLElement) : null);
  focusNext = null;
  keystrokeOptions.innerHTML = '';
  const hotkeyMenuToggle = document.querySelector<HTMLButtonElement>('#hotkey-menu-toggle');
  if (!hotkeyMenuToggle) {
    acknowledgeSpwashiLonging('wondering about hotkey menu toggle');
    return;
  }
  hotkeyMenuToggle.onclick = () => {
    toggleHotkeyMenu();
  };
  clearKeystrokeStates();
  setKeystrokeRerender(initHotkeyButtons);
  trackMenuContext();
  // A closed menu is at rest: no row open, nothing said.
  if (document.body.dataset.interfaceDepth !== HOTKEY_OPTION) {
    openRow = '';
    said = '';
  }

  const families = new Map<string, Member[]>();
  getSpwashiKeystrokeOptions()
    .map(option => option as FactshiftKeystrokeOption)
    .forEach((option, index) => {
      if (!option.callback || !titleOf(option.title)) return;
      if (!(option.when?.() ?? true)) return;
      const family = option.family || keyOf(option, index);
      if (!families.has(family)) families.set(family, []);
      families.get(family)!.push({ option, key: keyOf(option, index) });
    });
  if (!families.has(openRow)) openRow = '';

  const redraw = (stop: Stop | null) => {
    focusNext = stop;
    initHotkeyButtons();
  };
  /** Do a verb: light it, say its Spw receipt at the foot, and rebuild the list around what it changed. */
  const act = (family: string, member: Member, button: HTMLButtonElement) => {
    pressed = { row: family, key: member.key, at: performance.now() };
    button.setAttribute('data-pressed', '');
    // The title read before the press is what the press leads to.
    const leadsTo = titleOf(member.option.title);
    const group = families.get(family) ?? [member];
    const spec = inferHotkeySpec({
      family,
      title: leadsTo,
      hasState: Boolean(member.option.state),
      index: Math.max(0, group.indexOf(member)),
      count: group.length,
      spw: member.option.spw,
    });
    const declined = member.option.callback?.() === 'declined';
    if (!declined) {
      recordActivation({
        kind: 'hotkey',
        id: `${family}:${member.key}`,
        family,
        label: leadsTo,
        spw: spec.expr,
      });
    }
    said = formatSpwReceipt(spec, leadsTo, declined);
    refreshKeystrokeStates();
  };
  const light = (button: HTMLButtonElement, family: string, key: string) => {
    if (pressed?.row !== family || pressed.key !== key) return;
    const left = PRESSED_MS - (performance.now() - pressed.at);
    if (left <= 0) return;
    button.setAttribute('data-pressed', '');
    setTimeout(() => button.removeAttribute('data-pressed'), left);
  };
  const addState = (button: HTMLButtonElement, option: FactshiftKeystrokeOption) => {
    if (!option.state) return;
    button.appendChild(document.createElement('span')).className = 'keystroke-state';
    registerKeystrokeState(button, option.state);
  };
  const addShortcut = (row: HTMLElement, option: FactshiftKeystrokeOption) => {
    if (!option.shortcut) return;
    const kbd = row.appendChild(document.createElement('kbd'));
    kbd.append('ctrl + ');
    kbd.appendChild(document.createElement('strong')).textContent = option.shortcutName || option.shortcut;
  };

  // =menu{forces; interface; save} shows those rows in that order (menuHandler.ts).
  const shownFamilies = ordered(families);
  if (shownFamilies.length < families.size) {
    const filterBar = keystrokeOptions.appendChild(document.createElement('li'));
    filterBar.className = 'keystroke-menu-filter';
    const expr = filterBar.appendChild(document.createElement('span'));
    expr.textContent = `=menu{${shownFamilies.map(([name]) => name).join('; ')}}`;
    const reset = filterBar.appendChild(document.createElement('button'));
    reset.type = 'button';
    reset.textContent = '=menu{*}';
    reset.title = 'Show every row';
    reset.onclick = () => {
      try {
        localStorage.removeItem(MENU_ROWS_KEY);
      } catch {
        // Ignore storage failure in private windows.
      }
      said = '=menu{*}';
      initHotkeyButtons();
    };
  }

  let lastLabel: string | null = null;
  for (const [family, members] of shownFamilies) {
    const at = activeMemberIndex(family, members);
    const shown = members[at];
    const { option } = shown;
    const open = openRow === family && members.length > 1;
    const bodyId = `keystroke-body-${family.replace(/[^\w-]+/g, '-')}`;

    const turn = (by: number) => {
      const next = members[(at + by + members.length) % members.length];
      writeChoice(family, next.key);
      initHotkeyButtons();
    };
    const setOpen = (value: boolean, stop: Stop) => {
      openRow = value ? family : '';
      redraw(stop);
    };

    const li = keystrokeOptions.appendChild(document.createElement('li'));
    li.dataset.shortcut = option.shortcutName || option.shortcut || '';
    li.dataset.row = family;
    if (open) li.dataset.open = '';

    // The category is said once, on the first row of the run that shares it,
    // on the list's left edge; the rows under it are its cluster.
    const names = categoriesOf(option.categories);
    const label = names.map(categoryMark).join(' ');
    const ctg = li.appendChild(document.createElement('span'));
    ctg.className = 'keystroke-category';
    if (label !== lastLabel) {
      if (lastLabel !== null) li.dataset.cluster = '';
      for (const name of names) {
        const word = ctg.appendChild(document.createElement('span'));
        word.dataset.category = name;
        word.textContent = categoryMark(name);
      }
    } else {
      ctg.setAttribute('aria-hidden', 'true');
    }
    lastLabel = label;

    const button = li.appendChild(document.createElement('button'));
    button.type = 'button';
    button.dataset.part = 'verb';
    button.dataset.key = shown.key;
    button.textContent = titleOf(option.title);
    if (option.spw) {
      const mark = button.appendChild(document.createElement('span'));
      mark.className = 'keystroke-spw';
      mark.setAttribute('aria-hidden', 'true');
      mark.textContent = option.spw;
    }
    let swiped = false;
    let pointerId = -1;
    let downX = 0;
    let downY = 0;
    let axis: 'x' | 'y' | null = null;
    let previewOffset = 0;
    const clearSlide = () => {
      pointerId = -1;
      axis = null;
      delete button.dataset.sliding;
      button.style.removeProperty('--slide-dx');
    };
    const showSlidePreview = (offset: number, nextIndex: number) => {
      if (!saidOutput) return;
      const foot = saidOutput.closest('.keystroke-said');
      if (offset === 0) {
        saidOutput.textContent = said;
        foot?.toggleAttribute('data-said', Boolean(said));
        return;
      }
      const next = members[nextIndex];
      const nextTitle = titleOf(next.option.title);
      saidOutput.textContent = `~ ${nextTitle} [${nextIndex + 1}/${members.length}]`;
      foot?.setAttribute('data-said', '');
    };
    button.addEventListener('pointerdown', (event) => {
      swiped = false;
      previewOffset = 0;
      axis = null;
      pointerId = event.pointerId;
      downX = event.clientX;
      downY = event.clientY;
    });
    button.addEventListener('pointermove', (event) => {
      if (members.length < 2 || event.pointerId !== pointerId) return;
      const dx = event.clientX - downX;
      const dy = event.clientY - downY;
      if (!axis) {
        if (Math.hypot(dx, dy) < 8) return;
        axis = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'x' : 'y';
        if (axis === 'y') return;
      }
      if (axis !== 'x') return;
      button.dataset.sliding = '';
      button.style.setProperty('--slide-dx', `${Math.max(-22, Math.min(22, dx * 0.45))}px`);
      const { offset, nextIndex } = computeSlideDelta(-dx, SWIPE_PX, members.length, at, true);
      if (offset !== previewOffset) {
        previewOffset = offset;
        showSlidePreview(offset, nextIndex);
      }
    });
    button.addEventListener('pointerup', (event) => {
      if (event.pointerId !== pointerId) return;
      const dx = event.clientX - downX;
      const wasX = axis === 'x';
      const offset = previewOffset || (wasX && Math.abs(dx) > SWIPE_PX ? (dx < 0 ? 1 : -1) : 0);
      clearSlide();
      if (members.length > 1 && offset !== 0 && (wasX || (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(event.clientY - downY)))) {
        swiped = true;
        turn(offset);
      } else {
        showSlidePreview(0, at);
      }
    });
    button.addEventListener('pointercancel', () => {
      clearSlide();
      showSlidePreview(0, at);
    });
    button.onclick = () => {
      if (swiped) {
        swiped = false;
        return;
      }
      act(family, shown, button);
    };
    light(button, family, shown.key);
    // The row's label is part of the press: a tap on it does the row's verb.
    ctg.addEventListener('click', () => button.click());
    addState(button, option);

    let more: HTMLButtonElement | null = null;
    if (members.length < 2) {
      // A row with one verb keeps the same right edge as a row that opens.
      li.appendChild(document.createElement('span')).className = 'keystroke-turn keystroke-turn--none';
    } else {
      // The row's right edge counts its verbs and opens them.
      more = li.appendChild(document.createElement('button'));
      more.type = 'button';
      more.className = 'keystroke-turn';
      more.dataset.part = 'turn';
      more.setAttribute('aria-expanded', String(open));
      more.setAttribute('aria-controls', bodyId);
      more.setAttribute('aria-label', `${family}: ${members.length} verbs`);
      more.title = open ? `close ${family}` : `${family}: ${members.map(member => titleOf(member.option.title)).join(', ')}`;
      more.appendChild(document.createElement('span')).className = 'keystroke-count';
      more.firstElementChild!.textContent = String(members.length);
      const mark = more.appendChild(document.createElement('span'));
      mark.className = 'keystroke-turn-mark';
      mark.setAttribute('aria-hidden', 'true');
      mark.textContent = '›';
      more.onclick = () => setOpen(!open, { row: family, part: 'turn' });
    }
    addShortcut(li, option);

    li.addEventListener('keydown', (event) => {
      const from = event.target as HTMLElement;
      const part = from.dataset?.part;
      if (!part) return;
      // ↑ and ↓ move between verbs; the canvas's own arrows wait.
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault();
        event.stopPropagation();
        step(keystrokeOptions, from, event.key === 'ArrowDown' ? 1 : -1);
        return;
      }
      if (members.length < 2) return;
      // Escape closes an open row before it closes the menu.
      if (event.key === 'Escape' && open) {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false, { row: family, part: 'turn' });
        return;
      }
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      event.stopPropagation();
      const forward = event.key === 'ArrowRight';
      // On the verb, ← → turn the row. On ›, → opens onto the verb showing and ← closes. Among the verbs, ← closes.
      if (part === 'verb') turn(forward ? 1 : -1);
      else if (part === 'turn' && forward && !open) setOpen(true, { row: family, part: 'body', key: shown.key });
      else if (!forward && open) setOpen(false, { row: family, part: 'turn' });
    });

    if (!open) continue;
    // Expanded verbs keep their family key and keyboard order.
    const body = li.appendChild(document.createElement('ul'));
    body.className = 'keystroke-body';
    body.id = bodyId;
    body.setAttribute('role', 'list');
    body.setAttribute('aria-label', `${family}: ${members.length} verbs`);
    let section = '';
    members.forEach((member, index) => {
      const item = body.appendChild(document.createElement('li'));
      const name = item.appendChild(document.createElement('span'));
      name.className = 'keystroke-row-name';
      const nextSection = member.option.section ?? '';
      if (nextSection && nextSection !== section) {
        name.textContent = nextSection;
        item.dataset.sectionStart = '';
      } else {
        name.setAttribute('aria-hidden', 'true');
        if (index === 0) name.textContent = family;
      }
      section = nextSection;
      const verb = item.appendChild(document.createElement('button'));
      verb.type = 'button';
      verb.dataset.part = 'body';
      verb.dataset.key = member.key;
      const memberTitle = titleOf(member.option.title);
      const spec = inferHotkeySpec({
        family,
        title: memberTitle,
        hasState: Boolean(member.option.state),
        index,
        count: members.length,
        spw: member.option.spw,
      });
      verb.textContent = memberTitle;
      const spwTag = verb.appendChild(document.createElement('span'));
      spwTag.className = 'keystroke-spw';
      spwTag.setAttribute('aria-hidden', 'true');
      spwTag.textContent = spec.expr.split(' ')[0];
      if (index === at) verb.setAttribute('aria-current', 'true');
      verb.onclick = () => {
        writeChoice(family, member.key);
        act(family, member, verb);
      };
      light(verb, family, member.key);
      addState(verb, member.option);
      item.appendChild(document.createElement('span')).className = 'keystroke-turn keystroke-turn--none';
      addShortcut(item, member.option);
    });
  }

  // The foot: what the last press did, kept one line tall so the rows never move for it.
  const foot = keystrokeOptions.appendChild(document.createElement('li'));
  foot.className = 'keystroke-said';
  if (!saidOutput) {
    saidOutput = document.createElement('output');
    saidOutput.setAttribute('aria-live', 'polite');
  }
  foot.appendChild(saidOutput);
  if (saidOutput.textContent !== said) saidOutput.textContent = said;
  foot.toggleAttribute('data-said', Boolean(said));

  if (focused) focusStop(keystrokeOptions, focused);
  keystrokeOptions.querySelector<HTMLElement>('li[data-open]')?.scrollIntoView({ block: 'nearest' });
}
