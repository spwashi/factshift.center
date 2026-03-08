import {executeCommand}      from "./execute-command";
import {patternsAndHandlers} from "./handlers/_";
import type {SpwHandlerMap, SpwSideEffects} from "./types";

export function processLine(line: string, sideEffects: SpwSideEffects): boolean {
  const handlers = patternsAndHandlers as SpwHandlerMap;
  for (const {regex, handler} of Object.values(handlers)) {
    const match = regex.exec(line);
    if (match && match[1]) {
      const values = match.slice(1);
      handler(sideEffects, ...values);
      return true;
    }
  }
  executeCommand(line, sideEffects);
  return false;
}
