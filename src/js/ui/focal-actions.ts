import { HOTKEY_OPTION, MAIN_MENU_OPTION } from "../util/toggle-interface-depth";

// The tool a tap brings back: the last one put away, Spw the first time.
let lastTool = 'spw';

export function getLastTool(): string {
  return lastTool;
}

export function setLastTool(mode: string): void {
  if (mode) lastTool = mode;
}

/**
 * What the lens's tap leads to: the tool it opens (the last one put away,
 * Spw the first time), or, with the tool open, the tool primed (its field in
 * focus); a menu, if open, closes first.
 */
export function focalNextAction(): { verb: 'tool' | 'menu'; label: string } {
  const depth = document.body.dataset.interfaceDepth ?? '';
  const mode = document.body.dataset.mode || '';
  if (depth === HOTKEY_OPTION || depth === MAIN_MENU_OPTION) {
    return { verb: 'tool', label: `${mode || lastTool} tool` };
  }
  // Open, the lens primes the tool; closed, it opens it.
  return { verb: 'menu', label: mode ? `${mode} primed` : `${lastTool} tool` };
}

/** What the handle's tap leads to, as an end state: it steps back one. */
export function handleTapLabel(): string {
  const depth = document.body.dataset.interfaceDepth ?? '';
  const mode = document.body.dataset.mode || '';
  if (depth === HOTKEY_OPTION || depth === MAIN_MENU_OPTION) return 'menu closed';
  if (mode) return `${mode} closed`;
  const lens = document.getElementById('tool-lens');
  return lens && !lens.hidden ? 'lens hidden' : 'lens';
}

/** A toggle is named for what it toggles; aria-expanded is its state. */
function setPressed(button: HTMLButtonElement, open: boolean, name: string, face?: string): void {
  button.textContent = face ?? name;
  button.setAttribute('aria-expanded', String(open));
  button.setAttribute('aria-label', name);
  button.title = `${name}${open ? ' (open)' : ''}`;
}

/** Name what the focal mark, the mode list and the shortcut list lead to. */
export function syncFocalActions(): void {
  const { label } = focalNextAction();

  const focal = document.getElementById('focal-square');
  if (focal) {
    const place = focal.dataset.focalLabel;
    const where = place ? ` at ${place}` : '';
    // The handle carries the tool and shows or hides its lens; the lens is
    // where a tap toggles the tool (label) and the arrows choose.
    const lens = document.getElementById('tool-lens');
    focal.setAttribute('aria-label', `Handle${where}: tap, ${handleTapLabel()}. Drag carries the tool.`);
    focal.title = `handle: ${handleTapLabel()}`;
    focal.dataset.focalNext = focalNextAction().verb;
    if (lens) lens.setAttribute('aria-label', `Lens: ${label}. Arrows: modes, menu, tool, new node.`);
  }

  const depth = document.body.dataset.interfaceDepth ?? '';
  const menu = document.querySelector<HTMLButtonElement>('#menu-toggle');
  if (menu) {
    setPressed(menu, depth === MAIN_MENU_OPTION, 'Mode menu');
  }
  const keys = document.querySelector<HTMLButtonElement>('#hotkey-menu-toggle');
  if (keys) {
    setPressed(keys, depth === HOTKEY_OPTION, 'Primary menu', '[...]');
  }

  const openMode = document.body.dataset.mode ?? '';
  document.querySelectorAll<HTMLButtonElement>('#mainmenu-shortcuts [data-mode-action] button').forEach((button) => {
    const mode = button.closest<HTMLElement>('[data-mode-action]')?.dataset.modeAction ?? '';
    const open = mode !== '' && mode === openMode;
    button.setAttribute('aria-pressed', String(open));
    button.removeAttribute('aria-label');
    button.title = `${mode}${open ? ' (open)' : ''}`;
  });
}
