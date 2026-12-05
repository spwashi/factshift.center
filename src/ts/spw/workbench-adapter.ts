import { parse, type ParseResult } from 'spw-workbench/parser'
import {
  collectPrecipitates,
  projectionToSpw,
} from 'spw-workbench/runtime'
import { createContourMemory, type ExpansionSlot } from '../memory/contour-memory'
import { getSpwashiState } from '../spwashi/state'

import type {
  FactshiftAppState,
  FactshiftWorkbenchAdapter,
  FactshiftWorkbenchRun,
  WorkbenchDiagnostics,
} from '../types/global'
import type { RunSpwOptions } from 'spw-workbench/runtime'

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
        traceCount: run.result.runtime.traces.length,
      }
    },
    contours,
    inferContour(source, key, path) {
      return contours.infer(source, key, path)
    },
    expandContour(source, key, slot: ExpansionSlot = 'opened', origin) {
      return contours.expand(source, key, slot, origin)
    },
    reduceContour(source, keyOrId, origin) {
      return contours.reduce(source, keyOrId, origin)
    },
  }

  target.workbench = adapter
  return adapter
}
