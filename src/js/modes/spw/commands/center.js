import { getSpwashiForces } from "../../../spwashi/parameters";
import { getSpwashiState } from "../../../spwashi/state";

export function runCenterCommand() {
  getSpwashiForces().centerStrength = 1;

  getSpwashiState().reinit();
}
