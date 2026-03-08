import {initKeystrokes} from "../../../init/hotkeys/_";
import { setSpwashiKeystrokeRevealOrder } from "../../../spwashi/ui";

export const extendMenu = `extended menu`.trim();

export function runMoreMenuOptionsCommand() {
  {
    setSpwashiKeystrokeRevealOrder(1);
    initKeystrokes();
  }
}
