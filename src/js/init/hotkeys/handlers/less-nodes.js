import {removeNodeCount} from "../../../simulation/nodes/data/set";
import { getSpwashiNodeParameters } from "../../../spwashi/parameters";
import { getSpwashiState } from "../../../spwashi/state";

export function lessNodes() {
  const spwashi = getSpwashiState();
  const amountToRemove = getSpwashiNodeParameters().count;
  removeNodeCount(amountToRemove);
  spwashi.reinit();
}
