import { getSpwashiForces } from "../../../spwashi/parameters";
import { reinitSpwashi } from "../../../spwashi/simulation-state";

export function runNoCenterCommand() {
  getSpwashiForces().centerStrength = 0;
  reinitSpwashi();
}
