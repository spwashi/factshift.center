import {toggleInterfaceDepthOptions} from "../../../util/toggle-interface-depth";
import { setSpwashiMinimalism } from "../../../spwashi/ui";

export function runMinimalismCommand() {
  {
    setSpwashiMinimalism(true);
    toggleInterfaceDepthOptions();
    document.body.dataset.displaymode = 'nodes';
    return;
  }
}
