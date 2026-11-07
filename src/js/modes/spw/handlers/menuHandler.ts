import { MENU_ROWS_KEY, initHotkeyButtons } from "../../../ui/hotkey-buttons";
import type { SpwHandler } from "../types";

// =menu{forces; interface; save} keeps the [...] menu to those rows, in that
// order ("keep this here, under this name"); =menu{} or =menu{*} shows every
// row again. The rows are named as the menu names its families: selection,
// more, fewer, save, store, transport, interface, forces, menu.
export const menuHandler: SpwHandler = {
  regex:   /^=menu(\{.*\})$/,
  handler: (_sideEffects, body) => {
    const names = body.slice(1, -1).split(/[;,.\s]+/).map(name => name.trim()).filter(name => name && name !== '*');
    try {
      if (names.length) localStorage.setItem(MENU_ROWS_KEY, JSON.stringify(names));
      else localStorage.removeItem(MENU_ROWS_KEY);
    } catch {
      // A private window keeps nothing; the rows return on reload.
    }
    initHotkeyButtons();
  },
};
