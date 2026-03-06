import {getSpwashiState} from "../../../spwashi/state";

export function runHonkCommand() {
  {
    getSpwashiState().honk();
    return;
  }
}
