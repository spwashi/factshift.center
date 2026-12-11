import {executeCommand}      from "./execute-command";
import {runDefaultCommand}   from "./commands/default";
import {patternsAndHandlers} from "./handlers/_";
import type {SpwHandlerMap, SpwSideEffects} from "./types";

// A word that names a command (home, link, group) runs it; asked once, the
// next run reads its prompt as Spw instead (spw-interpret.ts offers it).
let asLines = false;
export function holdNextRunAsLines(): void {
  asLines = true;
}
export function endRunAsLines(): void {
  asLines = false;
}
/** Whether this run reads its prompt as Spw only: a rule (`^node{…}`) is then held as nodes, not taken. */
export const holdingAsLines = (): boolean => asLines;

export function processLine(line: string, sideEffects: SpwSideEffects): boolean {
  if (asLines) {
    runDefaultCommand(sideEffects, line);
    return false;
  }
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
