import {runDisableSoundsCommand, runEnableSoundsCommand} from "../modes/spw/commands/sounds";
import {acknowledgeSpwashiLonging} from "../spwashi/callbacks";

export function initEnableSoundsButton() {
  const enableSoundsButton = document.querySelector('.enable-sounds');
  if (!enableSoundsButton) {
    acknowledgeSpwashiLonging('wondering about enable sounds button');
    return;
  }
  const disableSoundsButton = document.querySelector('.disable-sounds');
  enableSoundsButton.addEventListener('click', (e) => {
    e.stopPropagation();
    runEnableSoundsCommand();
  });
  disableSoundsButton.addEventListener('click', (e) => {
    e.stopPropagation();
    runDisableSoundsCommand();
  });
}
