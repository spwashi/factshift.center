import {toggleHotkeyMenu} from "../init/hotkeys/handlers/toggle-hotkey-menu";
import {acknowledgeSpwashiLonging} from "../spwashi/callbacks";
import {
  getSpwashiKeystrokeOptions,
  getSpwashiKeystrokeRevealOrder,
} from "../spwashi/ui";
import { clearKeystrokeStates, refreshKeystrokeStates, registerKeystrokeState, setKeystrokeRerender } from "./keystroke-states";
import type { FactshiftKeystrokeOption } from "../../ts/types/global";

const titleOf = (title: FactshiftKeystrokeOption['title']): string =>
  (typeof title === 'function' ? title() : title) ?? '';

/**
 * The [...] menu: a row per action, named for where it leads, listed only
 * while it has something to act on. The list is rebuilt after a press (rows
 * come and go with what is on the canvas), and focus stays on its row.
 */
export function initHotkeyButtons(): void {
  const keystrokeOptions = document.querySelector<HTMLElement>('#keystroke-options');
  if (!keystrokeOptions) {
    acknowledgeSpwashiLonging('wondering about keystroke options');
    return;
  }
  const focusedRow = keystrokeOptions.contains(document.activeElement)
    ? document.activeElement?.closest<HTMLElement>('li')?.dataset.row ?? ''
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
  getSpwashiKeystrokeOptions()
    .map(option => option as FactshiftKeystrokeOption)
    .filter(option => (option.revealOrder ?? 0) <= getSpwashiKeystrokeRevealOrder())
    .filter(option => option.when?.() ?? true)
    .forEach((option, index) => {
      const {shortcut, categories = [], callback, shortcutName, state} = option;
      const title = titleOf(option.title);
      if (!title || !callback) return;
      const handler = (): void => {
        callback();
        refreshKeystrokeStates();
      };
      const li = keystrokeOptions.appendChild(document.createElement('li'));
      li.dataset.shortcut = shortcutName || shortcut || '';
      li.dataset.row = shortcut || `row-${index}`;
      // Every row names its category, on the list's left edge.
      const ctg = li.appendChild(document.createElement('span'));
      ctg.className = 'keystroke-category';
      ctg.innerHTML = categories.map(name => `<span data-category="${name}">[${name}]</span>`).join('');
      const button = li.appendChild(document.createElement('button'));
      button.type = 'button';
      button.onclick = handler;
      button.textContent = title;
      if (state) {
        const mark = button.appendChild(document.createElement('span'));
        mark.className = 'keystroke-state';
        registerKeystrokeState(button, state);
      }
      if (shortcut) {
        const kbd = li.appendChild(document.createElement('kbd'));
        kbd.innerHTML = `ctrl + <strong>${shortcutName || shortcut}</strong>`;
      }
    });
  if (focusedRow) {
    keystrokeOptions.querySelector<HTMLButtonElement>(`li[data-row="${CSS.escape(focusedRow)}"] button`)?.focus({ preventScroll: true });
  }
}
