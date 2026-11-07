import {toggleHotkeyMenu} from "../init/hotkeys/handlers/toggle-hotkey-menu";
import {acknowledgeSpwashiLonging} from "../spwashi/callbacks";
import { getSpwashiKeystrokeOptions } from "../spwashi/ui";
import { clearKeystrokeStates, refreshKeystrokeStates, registerKeystrokeState, setKeystrokeRerender } from "./keystroke-states";
import type { FactshiftKeystrokeOption } from "../../ts/types/global";

const titleOf = (title: FactshiftKeystrokeOption['title']): string =>
  (typeof title === 'function' ? title() : title) ?? '';
const categoriesOf = (categories: FactshiftKeystrokeOption['categories']): string[] =>
  (typeof categories === 'function' ? categories() : categories) ?? [];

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
 * The [...] menu: one row per family of verbs. The row shows one verb (the
 * one last chosen, while it can act), a tap does it, and a swipe across the
 * button, its › at the row's right edge, or ← → on the keyboard turns the row
 * to another. Rows are listed only while a verb in them can act. The list is
 * rebuilt after a press, and focus stays on its row.
 */
// The row last pressed, lit for a moment after the list rebuilds, so a tap
// on a phone is seen to land.
let pressed: { row: string; at: number } | null = null;
const PRESSED_MS = 700;

/** The rows a =menu line names, in its order; every row when none is kept. */
export const MENU_ROWS_KEY = 'factshift.menu.rows';
function ordered<T>(families: Map<string, T>): Array<[string, T]> {
  let names: string[] = [];
  try {
    const kept = JSON.parse(localStorage.getItem(MENU_ROWS_KEY) || '[]');
    if (Array.isArray(kept)) names = kept.filter((name): name is string => typeof name === 'string');
  } catch {
    // Nothing kept, or unreadable: every row, as written.
  }
  if (!names.length) return [...families];
  return names.filter(name => families.has(name)).map(name => [name, families.get(name)!] as [string, T]);
}

export function initHotkeyButtons(): void {
  const keystrokeOptions = document.querySelector<HTMLElement>('#keystroke-options');
  if (!keystrokeOptions) {
    acknowledgeSpwashiLonging('wondering about keystroke options');
    return;
  }
  const focusedRow = keystrokeOptions.contains(document.activeElement)
    ? `${document.activeElement?.closest<HTMLElement>('li')?.dataset.row ?? ''}|${(document.activeElement as HTMLElement | null)?.dataset.part ?? ''}`
    : '';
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

  const families = new Map<string, Array<{ option: FactshiftKeystrokeOption; key: string }>>();
  getSpwashiKeystrokeOptions()
    .map(option => option as FactshiftKeystrokeOption)
    .forEach((option, index) => {
      if (!option.callback || !titleOf(option.title)) return;
      if (!(option.when?.() ?? true)) return;
      const family = option.family || keyOf(option, index);
      if (!families.has(family)) families.set(family, []);
      families.get(family)!.push({ option, key: keyOf(option, index) });
    });

  // =menu{forces; interface; save} shows those rows in that order (menuHandler.ts).
  for (const [family, members] of ordered(families)) {
    const chosen = readChoice(family);
    const at = Math.max(0, members.findIndex(member => member.key === chosen));
    const { option } = members[at];
    const { shortcut, callback, shortcutName, state } = option;
    const title = titleOf(option.title);

    const turn = (step: number) => {
      const next = members[(at + step + members.length) % members.length];
      writeChoice(family, next.key);
      initHotkeyButtons();
    };

    const li = keystrokeOptions.appendChild(document.createElement('li'));
    li.dataset.shortcut = shortcutName || shortcut || '';
    li.dataset.row = family;
    // Every row names its category, on the list's left edge.
    const ctg = li.appendChild(document.createElement('span'));
    ctg.className = 'keystroke-category';
    ctg.innerHTML = categoriesOf(option.categories).map(name => `<span data-category="${name}">[${name}]</span>`).join('');

    const button = li.appendChild(document.createElement('button'));
    button.type = 'button';
    button.dataset.part = 'verb';
    button.textContent = title;
    let swiped = false;
    let downX = 0;
    let downY = 0;
    button.addEventListener('pointerdown', (event) => {
      swiped = false;
      downX = event.clientX;
      downY = event.clientY;
    });
    button.addEventListener('pointerup', (event) => {
      const dx = event.clientX - downX;
      if (members.length > 1 && Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(event.clientY - downY)) {
        swiped = true;
        turn(dx < 0 ? 1 : -1);
      }
    });
    button.onclick = () => {
      if (swiped) {
        swiped = false;
        return;
      }
      pressed = { row: family, at: performance.now() };
      button.setAttribute('data-pressed', '');
      callback?.();
      refreshKeystrokeStates();
    };
    if (pressed?.row === family) {
      const left = PRESSED_MS - (performance.now() - pressed.at);
      if (left > 0) {
        button.setAttribute('data-pressed', '');
        setTimeout(() => button.removeAttribute('data-pressed'), left);
      }
    }
    button.addEventListener('keydown', (event) => {
      // ↑ and ↓ move between rows; the canvas's own arrows wait.
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault();
        event.stopPropagation();
        const row = event.key === 'ArrowDown' ? li.nextElementSibling : li.previousElementSibling;
        row?.querySelector<HTMLButtonElement>('button[data-part="verb"]')?.focus({ preventScroll: true });
        return;
      }
      if (members.length < 2) return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        event.stopPropagation();
        turn(event.key === 'ArrowRight' ? 1 : -1);
      }
    });
    // The row's label is part of the press: a tap on it does the row's verb.
    ctg.addEventListener('click', () => button.click());
    if (state) {
      const mark = button.appendChild(document.createElement('span'));
      mark.className = 'keystroke-state';
      registerKeystrokeState(button, state);
    }
    if (members.length < 2) {
      // A row with one verb keeps the same right edge as a row that turns.
      li.appendChild(document.createElement('span')).className = 'keystroke-turn keystroke-turn--none';
    } else {
      // The row's right edge turns it to its next verb.
      const next = li.appendChild(document.createElement('button'));
      next.type = 'button';
      next.className = 'keystroke-turn';
      next.dataset.part = 'turn';
      next.textContent = '›';
      next.title = `next: ${titleOf(members[(at + 1) % members.length].option.title)}`;
      next.setAttribute('aria-label', `Next verb in this row: ${titleOf(members[(at + 1) % members.length].option.title)}`);
      next.onclick = () => turn(1);
    }
    if (shortcut) {
      const kbd = li.appendChild(document.createElement('kbd'));
      kbd.innerHTML = `ctrl + <strong>${shortcutName || shortcut}</strong>`;
    }
  }
  if (focusedRow) {
    const [row, part] = focusedRow.split('|');
    keystrokeOptions
      .querySelector<HTMLButtonElement>(`li[data-row="${CSS.escape(row)}"] button[data-part="${CSS.escape(part || 'verb')}"]`)
      ?.focus({ preventScroll: true });
  }
}
