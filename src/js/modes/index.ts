import {
  getSpwashiMode,
  getSpwashiModeOrder,
  notifySpwashiModeChange,
  setSpwashiMode,
} from "../spwashi/navigation";
import { acknowledgeSpwashiLonging } from "../spwashi/callbacks";
import { attachToolTile } from "../ui/tool-tiles";
import { recordActivation } from "../ui/activation-trail";

const MODE_NAVIGATION_FEATURE = 'mode-navigation';

export function getDocumentMode(): string | null | undefined {
  return getSpwashiMode();
}

export function setDocumentMode(
  mode: string | null = null,
  doToggle = true,
  direct = false,
): void {
  let nextMode = mode;
  if (doToggle && getDocumentMode() === nextMode) nextMode = null;
  setSpwashiMode(nextMode);
  document.body.dataset.mode = nextMode ?? '';
  if (nextMode) {
    recordActivation({
      kind: 'mode',
      id: nextMode,
      family: nextMode,
      label: `@${nextMode}`,
      spw: `^mode @${nextMode}`,
    });
  }
  notifySpwashiModeChange(nextMode, direct);
}

function createModeSelectionItem(mode: string): HTMLLIElement {
  const li = document.createElement('li');
  li.dataset.modeAction = mode;
  li.dataset.interfaceElement = 'main-menu';
  li.dataset.spwFeature = MODE_NAVIGATION_FEATURE;

  const button = document.createElement('button');
  button.id = `mode-selector--${mode}`;
  button.innerText = mode;
  button.dataset.spwFeature = MODE_NAVIGATION_FEATURE;

  li.appendChild(button);
  // A swipe → on the tile takes what the tool has primed (tool-tiles.ts).
  attachToolTile(button, mode);
  return li;
}

export function initializeModeSelection(
  starterMode: string | null = null,
): void {
  const menu = document.querySelector<HTMLOListElement>('#mainmenu-shortcuts ol');
  if (!menu) {
    acknowledgeSpwashiLonging('wondering about menu')
    return;
  }

  menu.innerHTML = '';
  getSpwashiModeOrder().forEach((mode) => {
    menu.appendChild(createModeSelectionItem(mode));
  });

  getSpwashiModeOrder().forEach((mode) => {
    const button = document.querySelector<HTMLButtonElement>(
      `#mode-selector--${mode}`,
    );
    if (!button) return;

    button.onclick = () => {
      setDocumentMode(getDocumentMode() === mode ? null : mode);
    };
  });

  setDocumentMode(starterMode);
}


export {getDataIndexForNumber} from "./dataindex/util";
