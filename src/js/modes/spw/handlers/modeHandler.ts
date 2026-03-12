import { setDocumentMode } from "../../index";
import type { SpwHandler } from "../types";

export const modeHandler: SpwHandler = {
  regex:   /^mode\s+(\w+)/,
  handler: (_sideEffects, mode) => {
    setDocumentMode(mode, false, true);
  }
};
