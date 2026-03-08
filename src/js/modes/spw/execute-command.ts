import {commands}          from "./commands/_";
import {runDefaultCommand} from "./commands/default";
import type {SpwCommandMap, SpwSideEffects} from "./types";

export function executeCommand(command: string, sideEffects: SpwSideEffects): unknown {
  const commandMap = commands as SpwCommandMap;
  const commandRunner = commandMap[command];
  if (commandRunner) {
    return commandRunner(sideEffects);
  }
  return runDefaultCommand(sideEffects, command);
}
