import {removeNodeCount} from "../../../simulation/nodes/data/set";
import { getSpwashiNodeParameters } from "../../../spwashi/parameters";
import { reinitSpwashi } from "../../../spwashi/simulation-state";

export function lessNodes() {
  const amountToRemove = getSpwashiNodeParameters().count ?? 0;
  removeNodeCount(amountToRemove);
  reinitSpwashi();
}
