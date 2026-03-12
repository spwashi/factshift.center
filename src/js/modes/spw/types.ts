import type { FactshiftSimulationNode } from "../../../ts/types/global";

export interface SpwInputResult {
  nextDocumentMode: string
  runtimeSource: string
  liveStrings: string[]
  valueStrings: string[]
}

export interface SpwSideEffects {
  physicsChange: boolean
  nextDocumentMode: string
  liveStrings: string[]
  valueStrings: string[]
  nodesSelected: FactshiftSimulationNode[]
  nodesAdded: FactshiftSimulationNode[]
  nodesImpacted: FactshiftSimulationNode[]
  nodesIgnored: FactshiftSimulationNode[]
  handleNode: (node: FactshiftSimulationNode) => void
}

export interface SpwHandler {
  regex: RegExp
  handler: (sideEffects: SpwSideEffects, ...values: string[]) => unknown
}

export type SpwHandlerMap = Record<string, SpwHandler>
export type SpwCommandRunner = (sideEffects: SpwSideEffects) => unknown
export type SpwCommandMap = Record<string, SpwCommandRunner>
