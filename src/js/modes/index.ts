import {
  getSpwashiMode,
  getSpwashiModeOrder,
  notifySpwashiModeChange,
  setSpwashiMode,
} from "../spwashi/navigation";
import { acknowledgeSpwashiLonging } from "../spwashi/callbacks";
import { attachToolTile } from "../ui/tool-tiles";
import { recordActivation } from "../ui/activation-trail";
import { MODE_LABELS, MODE_SIGILS } from "./sigils";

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
      label: `@${MODE_LABELS[nextMode] ?? nextMode}`,
      spw: `^mode @${nextMode}`,
    });
  }
  notifySpwashiModeChange(nextMode, direct);
}

function createModeSelectionItem(mode: string): HTMLLIElement {
  const li = document.createElement('li');
  const sigil = MODE_SIGILS[mode] ?? '';
  li.dataset.modeAction = mode;
  li.dataset.modeSigil = sigil;
  li.dataset.interfaceElement = 'main-menu';
  li.dataset.spwFeature = MODE_NAVIGATION_FEATURE;

  const button = document.createElement('button');
  button.id = `mode-selector--${mode}`;
  button.dataset.modeSigil = sigil;
  button.dataset.spwFeature = MODE_NAVIGATION_FEATURE;
  const label = MODE_LABELS[mode] ?? mode;
  button.setAttribute('aria-label', label);
  button.title = sigil ? `${sigil} ${label}` : label;

  if (sigil) {
    const sigilEl = document.createElement('span');
    sigilEl.className = 'mode-sigil';
    sigilEl.setAttribute('aria-hidden', 'true');
    sigilEl.textContent = sigil;
    button.appendChild(sigilEl);
  }

  const labelEl = document.createElement('span');
  labelEl.className = 'mode-label';
  labelEl.textContent = label;
  button.appendChild(labelEl);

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
