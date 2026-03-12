import {toggleHotkeyMenu} from "../init/hotkeys/handlers/toggle-hotkey-menu";
import {acknowledgeSpwashiLonging} from "../spwashi/callbacks";
import {
  getSpwashiKeystrokeOptions,
  getSpwashiKeystrokeRevealOrder,
} from "../spwashi/ui";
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
  getSpwashiKeystrokeOptions()
    .map(option => option as FactshiftKeystrokeOption)
    .filter(option => (option.revealOrder ?? 0) <= getSpwashiKeystrokeRevealOrder())
    .forEach(({shortcut, categories = [], title, callback, shortcutName}) => {
      if (!title || !callback) return;
      const handler = (): void => {
        callback();
      };
      const li = keystrokeOptions.appendChild(document.createElement('li'));
      li.dataset.shortcut = shortcutName || shortcut || '';
      const ctg = li.appendChild(document.createElement('span'));
      ctg.className = 'keystroke-category';
      ctg.innerHTML = categories.map(category => `<span data-category="${category}">[${category}]</span>`).join('');
      const button = li.appendChild(document.createElement('button'));
      button.onclick = handler;
      button.innerHTML = title;
      const kbd = li.appendChild(document.createElement('kbd'));
      kbd.innerHTML = `ctrl + <strong>${shortcutName || shortcut || ''}</strong>`;
    });
}
