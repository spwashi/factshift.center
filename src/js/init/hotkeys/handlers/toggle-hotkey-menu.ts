import {HOTKEY_OPTION, MINIMALISM_OPTION, STANDARD_OPTION, toggleInterfaceDepthOptions} from "../../../util/toggle-interface-depth";
import {isSpwashiMinimalismEnabled} from "../../../spwashi/ui";
import {syncFocalActions} from "../../../ui/focal-actions";

export function toggleHotkeyMenu() {
  toggleInterfaceDepthOptions([
                                HOTKEY_OPTION,
                                !isSpwashiMinimalismEnabled() ? STANDARD_OPTION : MINIMALISM_OPTION
                              ]);
  syncFocalActions();
}
