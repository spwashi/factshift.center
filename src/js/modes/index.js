import {
  getSpwashiMode,
  getSpwashiModeOrder,
  notifySpwashiModeChange,
  setSpwashiMode,
} from "../spwashi/navigation";
import { acknowledgeSpwashiLonging } from "../spwashi/callbacks";

export const getDocumentMode = () => {
  return getSpwashiMode();
}
export const setDocumentMode = (mode, doToggle = true, direct = false) => {
  if (doToggle && getDocumentMode() === mode) mode = null;
  setSpwashiMode(mode);
  document.body.dataset.mode     = mode;
  notifySpwashiModeChange(mode, direct);
};

export function initializeModeSelection(starterMode) {
  const modeNavigationFeature = 'mode-navigation';
  const menu     = document.querySelector('#mainmenu-shortcuts ol');
  if (!menu) {
    acknowledgeSpwashiLonging('wondering about menu')
    return;
  }
  menu.innerHTML = '';
  getSpwashiModeOrder().forEach((mode) => {
    const li                    = document.createElement('li');
    li.dataset.modeAction       = mode;
    li.dataset.interfaceElement = 'main-menu';
    li.dataset.spwFeature       = modeNavigationFeature;
    const button                = document.createElement('button');
    button.id                   = `mode-selector--${mode}`;
    button.innerText            = mode;
    button.dataset.spwFeature   = modeNavigationFeature;
    li.appendChild(button);
    menu.appendChild(li);
  });

  getSpwashiModeOrder().forEach((mode) => {
    const button   = document.querySelector(`#mode-selector--${mode}`);
    button.onclick = () => {
      setDocumentMode(getDocumentMode() === mode ? null : mode);
    }
  });

  setDocumentMode(starterMode)
}


export {getDataIndexForNumber} from "./dataindex/util";
