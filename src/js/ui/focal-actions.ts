import { getSpwashiItem } from "../spwashi/storage";
import { HOTKEY_OPTION, MAIN_MENU_OPTION } from "../util/toggle-interface-depth";

function rememberedMode(): string {
  const mode = getSpwashiItem('mode', 'focal.root');
  return typeof mode === 'string' ? mode : '';
}

/** The focal mark holds a place. Its click does one next thing. */
export function focalNextAction(): { verb: string; label: string; phrase: string } {
  const mode = rememberedMode();
  const open = document.body.dataset.mode ?? '';
  if (mode && open === mode) {
    return { verb: 'close', label: `Close ${mode}`, phrase: `close ${mode}` };
  }
  if (mode) return { verb: 'open', label: `Open ${mode}`, phrase: `open ${mode}` };
  return { verb: 'menu', label: 'Open menu', phrase: 'menu' };
}

function setPressed(button: HTMLButtonElement, open: boolean, name: string): void {
  const label = open ? `Close ${name.toLowerCase()}` : `Open ${name.toLowerCase()}`;
  button.textContent = open ? 'Close' : name;
  button.setAttribute('aria-expanded', String(open));
  button.setAttribute('aria-label', label);
  button.title = label;
}

/** Name the next open or close on the focal mark, the mode list, and the shortcut list. */
export function syncFocalActions(): void {
  const { phrase, label } = focalNextAction();
  const action = document.getElementById('focal-action');
  if (action) action.textContent = phrase;

  const focal = document.getElementById('focal-square');
  if (focal) {
    const place = focal.dataset.focalLabel;
    const where = place ? ` at ${place}` : '';
    focal.setAttribute('aria-label', `${label}. Drag to move the mark${where}.`);
    focal.title = `${label}. Drag moves the mark.`;
  }

  const depth = document.body.dataset.interfaceDepth ?? '';
  const menu = document.querySelector<HTMLButtonElement>('#menu-toggle');
  if (menu) {
    setPressed(menu, depth === MAIN_MENU_OPTION, 'Menu');
  }
  const keys = document.querySelector<HTMLButtonElement>('#hotkey-menu-toggle');
  if (keys) {
    setPressed(keys, depth === HOTKEY_OPTION, 'Shortcuts');
  }

  const openMode = document.body.dataset.mode ?? '';
  document.querySelectorAll<HTMLButtonElement>('#mainmenu-shortcuts [data-mode-action] button').forEach((button) => {
    const mode = button.closest<HTMLElement>('[data-mode-action]')?.dataset.modeAction ?? '';
    const open = mode !== '' && mode === openMode;
    const word = open ? 'Close' : 'Open';
    button.dataset.actionLabel = open ? 'close' : 'open';
    button.setAttribute('aria-pressed', String(open));
    button.setAttribute('aria-label', `${word} ${mode}`);
    button.title = `${word} ${mode}`;
  });
}
