import { getSpwashiForces } from "../../../spwashi/parameters";
import { getSpwashiState } from "../../../spwashi/state";

export function runNoCenterCommand() {
  getSpwashiForces().centerStrength = 0;
  getSpwashiState().reinit();
}
