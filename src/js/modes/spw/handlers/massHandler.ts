import { getSelectedNodes } from "../../../simulation/selection";
import { getAllNodes } from "../../../simulation/nodes/data/selectors/multiple";
import { invalidateWellCache } from "../../../../ts/simulation/forces";
import type { SpwHandler } from "../types";

export const massHandler: SpwHandler = {
  regex:   /^mass=(\d+(?:\.\d+)?)/,
  handler: (_sideEffects, value) => {
    const mass = parseFloat(value);
    const targets = getSelectedNodes().length > 0 ? getSelectedNodes() : getAllNodes();
    for (const node of targets) {
      node.mass = mass;
    }
    invalidateWellCache();
  }
};
