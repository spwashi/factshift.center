import { parse, type CompiledPart, type ParseResult } from 'spw-workbench/parser'
import { produceNormalizedSourceProducts, SOURCE_NORMALIZE_PRODUCT } from '@spwashi/spw-seed'
import {
  collectPrecipitates,
  projectionToSpw,
} from 'spw-workbench/runtime'
import { createContourMemory, type ExpansionSlot } from '../memory/contour-memory'
import {
  getSessionMemoryBudget,
  peekSessionRegister,
  readSessionPart,
  rememberSessionParts,
  restoreSessionRegisters,
  sessionPartKeys,
  sessionRegisterPressure,
  setSessionMemoryBudget,
  settleSessionRegisters,
  snapshotSessionRegisters,
  staleSessionParts,
} from './session-context'
import { getSpwashiState } from '../spwashi/state'

import type {
  FactshiftAppState,
  FactshiftWorkbenchAdapter,
  FactshiftWorkbenchRun,
  WorkbenchDiagnostics,
} from '../types/global'
import type { RegisterSnapshot, RememberPartsOptions, RunSpwOptions } from 'spw-workbench/runtime'

function diagnosticsFromParse(
  result: ParseResult,
): WorkbenchDiagnostics {
  return {
    success: result.success,
    tokenCount: result.tokens.length,
    errorCount: result.errors.length,
    warningCount: result.warnings.length,
    durationMs: result.duration,
    lexProfile: result.lexProfile,
  }
}

function diagnosticsFromSource(source: string): WorkbenchDiagnostics {
  // Diagnostics read counts and duration without a rule trace.
  return diagnosticsFromParse(parse(source, { eventPolicy: 'none' }))
}

function createWorkbenchRun(
  source: string,
  options: RunSpwOptions = {},
): FactshiftWorkbenchRun {
  const { precipitates, result, telemetry } = collectPrecipitates(source, options)

  return {
    at: new Date().toISOString(),
    source,
    result,
    precipitates,
    events: telemetry.events,
    resonances: telemetry.resonances,
    projectionSpw: projectionToSpw(precipitates),
  }
}

export function installWorkbench(
  target: FactshiftAppState = getSpwashiState()
): FactshiftWorkbenchAdapter {
  let latestRun: FactshiftWorkbenchRun | null = null
  const contours = createContourMemory()

  function rememberRun(
    source: string,
    options: RunSpwOptions = {},
  ): FactshiftWorkbenchRun {
    latestRun = createWorkbenchRun(source, options)
    return latestRun
  }

  const adapter: FactshiftWorkbenchAdapter = {
    parseForDiagnostics(source) {
      return diagnosticsFromSource(source)
    },
    inspectSource(source, at) {
      const products = produceNormalizedSourceProducts(source, { at, eventPolicy: 'none' })
      return products.find(product => product.product === SOURCE_NORMALIZE_PRODUCT)
    },
    runPipeline(source) {
      return rememberRun(source).result
    },
    runSession(source, options) {
      return rememberRun(source, options)
    },
    getLatestRun() {
      return latestRun
    },
    summarize(source) {
      const run = rememberRun(source)
      const diagnostics = diagnosticsFromParse(run.result.parse)

      if (!run.result.success) {
        return diagnostics
      }

      return {
        ...diagnostics,
        registerCount: Object.keys(run.result.runtime.registers.entries).length,
        partCount: sessionPartKeys().length,
        traceCount: run.result.runtime.traces.length,
      }
    },
    contours,
    inferContour(source, key, path) {
      const result = contours.infer(source, key, path)
      if (result?.compiled.length) rememberSessionParts(result.compiled)
      return result
    },
    expandContour(source, key, slot: ExpansionSlot = 'opened', origin) {
      const result = contours.expand(source, key, slot, origin)
      if (result?.compiled.length) rememberSessionParts(result.compiled)
      return result
    },
    reduceContour(source, keyOrId, origin) {
      const result = contours.reduce(source, keyOrId, origin)
      if (result?.compiled.length) rememberSessionParts(result.compiled)
      return result
    },
    rememberParts(parts: readonly CompiledPart[], options?: RememberPartsOptions) {
      return rememberSessionParts(parts, options)
    },
    staleParts(source: string, options?: { prefix?: string; path?: string }) {
      const table = contours.partTableOf(source, options?.path)
      return staleSessionParts(table, options?.prefix ? { prefix: options.prefix } : undefined)
    },
    readPart(partKey: string, prefix?: string) {
      return readSessionPart(partKey, prefix)
    },
    peekRegister(key?: string) {
      return peekSessionRegister(key)
    },
    listParts(prefix?: string) {
      return sessionPartKeys(prefix)
    },
    memoryPressure() {
      return sessionRegisterPressure()
    },
    getMemoryBudget() {
      return getSessionMemoryBudget()
    },
    setMemoryBudget(next) {
      return setSessionMemoryBudget(next)
    },
    settleMemory() {
      return settleSessionRegisters()
    },
    snapshotRegisters() {
      return snapshotSessionRegisters()
    },
    restoreRegisters(snapshot: RegisterSnapshot) {
      restoreSessionRegisters(snapshot)
    },
  }

  target.workbench = adapter
  return adapter
}
