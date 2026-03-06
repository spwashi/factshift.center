import {getSpwashiState} from "../../../spwashi/state";

export function runBonkCommand() {
  {
    getSpwashiState().bonk();
    return;
  }
}
