import { getSpwashiParameters } from "../spwashi/parameters";
import { getSpwashiState } from "../spwashi/state";

export const getDocumentMode = () => {
  return getSpwashiParameters().mode;
}
export const setDocumentMode = (mode, doToggle = true, direct = false) => {
  const spwashi = getSpwashiState();
  const parameters = getSpwashiParameters();
  if (doToggle && getDocumentMode() === mode) mode = null;
  parameters.mode = mode;
  document.body.dataset.mode     = mode;
  spwashi.onModeChange(mode, direct);
};

export function initializeModeSelection(starterMode) {
  const spwashi = getSpwashiState();
  const modeNavigationFeature = 'mode-navigation';
  const menu     = document.querySelector('#mainmenu-shortcuts ol');
  if (!menu) {
    spwashi.callbacks.acknowledgeLonging('wondering about menu')
    return;
  }
  menu.innerHTML = '';
  spwashi.modeOrder.forEach((mode) => {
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

  spwashi.modeOrder.forEach((mode) => {
    const button   = document.querySelector(`#mode-selector--${mode}`);
    button.onclick = () => {
      setDocumentMode(getDocumentMode() === mode ? null : mode);
    }
  });

  setDocumentMode(starterMode)
}


export {getDataIndexForNumber} from "./dataindex/util";
