import { setDimensionalForceStrength } from "../../../../ts/simulation/dimensional-forces";
import { DIMENSION_NAMES, type DimensionName } from "../../../../ts/domains/config";
import type { SpwHandler } from "../types";

export const dimensionalForceHandler: SpwHandler = {
  regex:   /^force\s+(\w+)\s+([\d.]+)/,
  handler: (_sideEffects, dimension, strength) => {
    if (DIMENSION_NAMES.includes(dimension as DimensionName)) {
      setDimensionalForceStrength(dimension as DimensionName, parseFloat(strength));
      _sideEffects.physicsChange = true;
    }
  }
};
