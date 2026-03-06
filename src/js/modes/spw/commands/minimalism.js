import {toggleInterfaceDepthOptions} from "../../../util/toggle-interface-depth";
import { assignSpwashiState } from "../../../spwashi/interface";

export function runMinimalismCommand() {
  {
    assignSpwashiState({ minimalism: true });
    toggleInterfaceDepthOptions();
    document.body.dataset.displaymode = 'nodes';
    return;
  }
}
