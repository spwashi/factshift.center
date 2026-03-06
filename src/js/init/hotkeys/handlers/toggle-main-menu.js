import {MAIN_MENU_OPTION, MINIMALISM_OPTION, STANDARD_OPTION, toggleInterfaceDepthOptions} from "../../../util/toggle-interface-depth";
import {isSpwashiMinimalismEnabled} from "../../../spwashi/controls";

export function toggleMainMenu() {
  toggleInterfaceDepthOptions([
                                MAIN_MENU_OPTION,
                                !isSpwashiMinimalismEnabled() ? STANDARD_OPTION : MINIMALISM_OPTION
                              ]);
}
