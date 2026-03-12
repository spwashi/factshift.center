import { getSelectedNodes } from "../../../simulation/selection";
import { getAllNodes } from "../../../simulation/nodes/data/selectors/multiple";
import type { SpwHandler } from "../types";

export const spinHandler: SpwHandler = {
  regex:   /^spin=(-?\d+(?:\.\d+)?)/,
  handler: (_sideEffects, value) => {
    const spin = parseFloat(value);
    const targets = getSelectedNodes().length > 0 ? getSelectedNodes() : getAllNodes();
    for (const node of targets) {
      node.spin = spin;
    }
  }
};
