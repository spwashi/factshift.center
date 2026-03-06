import {initKeystrokes} from "../../../init/hotkeys/_";
import { assignSpwashiState } from "../../../spwashi/interface";

export const extendMenu = `extended menu`.trim();

export function runMoreMenuOptionsCommand() {
  {
    assignSpwashiState({ keystrokeRevealOrder: 1 });
    initKeystrokes();
  }
}
