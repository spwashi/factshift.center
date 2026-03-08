import {runDisableSoundsCommand, runEnableSoundsCommand} from "../modes/spw/commands/sounds";
import {acknowledgeSpwashiLonging} from "../spwashi/callbacks";

export function initEnableSoundsButton(): void {
  const enableSoundsButton = document.querySelector<HTMLButtonElement>('.enable-sounds');
  if (!enableSoundsButton) {
    acknowledgeSpwashiLonging('wondering about enable sounds button');
    return;
  }
  const disableSoundsButton = document.querySelector<HTMLButtonElement>('.disable-sounds');
  if (!disableSoundsButton) {
    acknowledgeSpwashiLonging('wondering about disable sounds button');
    return;
  }
  enableSoundsButton.addEventListener('click', (event: MouseEvent) => {
    event.stopPropagation();
    runEnableSoundsCommand();
  });
  disableSoundsButton.addEventListener('click', (event: MouseEvent) => {
    event.stopPropagation();
    runDisableSoundsCommand();
  });
}
