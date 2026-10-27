import {toggleHotkeyMenu} from "../init/hotkeys/handlers/toggle-hotkey-menu";
import {acknowledgeSpwashiLonging} from "../spwashi/callbacks";
import {
  getSpwashiKeystrokeOptions,
  getSpwashiKeystrokeRevealOrder,
} from "../spwashi/ui";
import { clearKeystrokeStates, refreshKeystrokeStates, registerKeystrokeState } from "./keystroke-states";
import type { FactshiftKeystrokeOption } from "../../ts/types/global";

export function initHotkeyButtons(): void {
  const keystrokeOptions = document.querySelector<HTMLElement>('#keystroke-options');
  if (!keystrokeOptions) {
    acknowledgeSpwashiLonging('wondering about keystroke options');
    return;
  }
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
  let previousCategory = '';
  getSpwashiKeystrokeOptions()
    .map(option => option as FactshiftKeystrokeOption)
    .filter(option => (option.revealOrder ?? 0) <= getSpwashiKeystrokeRevealOrder())
    .forEach(({shortcut, categories = [], title, callback, shortcutName, state}) => {
      if (!title || !callback) return;
      const handler = (): void => {
        callback();
        refreshKeystrokeStates();
      };
      const li = keystrokeOptions.appendChild(document.createElement('li'));
      li.dataset.shortcut = shortcutName || shortcut || '';
      // A category is named once, on the first row of its run.
      const category = categories.join(' ');
      const ctg = li.appendChild(document.createElement('span'));
      ctg.className = 'keystroke-category';
      if (category !== previousCategory) {
        ctg.innerHTML = categories.map(name => `<span data-category="${name}">[${name}]</span>`).join('');
      }
      previousCategory = category;
      const button = li.appendChild(document.createElement('button'));
      button.type = 'button';
      button.onclick = handler;
      button.textContent = title;
      if (state) {
        // A word or number is part of the button's name; on and off are already
        // said by aria-pressed, so their mark is for the eye only.
        const mark = button.appendChild(document.createElement('span'));
        mark.className = 'keystroke-state';
        if (typeof state() === 'boolean') mark.setAttribute('aria-hidden', 'true');
        registerKeystrokeState(button, state);
      }
      if (shortcut) {
        const kbd = li.appendChild(document.createElement('kbd'));
        kbd.innerHTML = `ctrl + <strong>${shortcutName || shortcut}</strong>`;
      }
    });
}
