import { toggleLayer } from "../../../../ts/domains/layers";
import type { SpwHandler } from "../types";

export const layerHandler: SpwHandler = {
  regex:   /^layer\s+(\w+)\s+(on|off)/,
  handler: (_sideEffects, layerName, state) => {
    toggleLayer(layerName, state === 'on');
  }
};
