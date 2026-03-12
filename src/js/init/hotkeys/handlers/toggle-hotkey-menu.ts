import {HOTKEY_OPTION, MINIMALISM_OPTION, STANDARD_OPTION, toggleInterfaceDepthOptions} from "../../../util/toggle-interface-depth";
import {isSpwashiMinimalismEnabled} from "../../../spwashi/ui";

export function toggleHotkeyMenu() {
  toggleInterfaceDepthOptions([
                                HOTKEY_OPTION,
                                !isSpwashiMinimalismEnabled() ? STANDARD_OPTION : MINIMALISM_OPTION
                              ]);
  const isOpen = document.body.dataset.interfaceDepth === HOTKEY_OPTION;
  document.getElementById('hotkey-menu-toggle')
    ?.setAttribute('aria-expanded', String(isOpen));
}
