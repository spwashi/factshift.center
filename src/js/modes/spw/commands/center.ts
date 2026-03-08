import { getSpwashiForces } from "../../../spwashi/parameters";
import { reinitSpwashi } from "../../../spwashi/simulation-state";

export function runCenterCommand() {
  getSpwashiForces().centerStrength = 1;

  reinitSpwashi();
}
