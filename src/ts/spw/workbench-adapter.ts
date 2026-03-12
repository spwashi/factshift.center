import { parse } from 'spw-workbench/parser'
import {
  collectPrecipitates,
  detectResonances,
  projectionToSpw,
  RegisterBank,
  Substrate,
} from 'spw-workbench/runtime'
import { getSpwashiState } from '../spwashi/state'

import type {
  FactshiftAppState,
  FactshiftWorkbenchAdapter,
  FactshiftWorkbenchRun,
  WorkbenchDiagnostics,
} from '../types/global'
import type { RunSpwOptions } from 'spw-workbench/runtime'

function diagnosticsFromParse(
  result: ReturnType<typeof parse>,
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
  return diagnosticsFromParse(parse(source))
}

function createWorkbenchRun(
  source: string,
  options: RunSpwOptions = {},
): FactshiftWorkbenchRun {
  const substrate = new Substrate('factshift-runtime')
  const registers = options.registers ?? new RegisterBank({}, substrate)
  const { precipitates, result } = collectPrecipitates(source, {
    ...options,
    registers,
  })
  const events = [...substrate.peek()]
  const resonances = detectResonances(substrate)

  return {
    at: new Date().toISOString(),
    source,
    result,
    precipitates,
    events,
    resonances,
    projectionSpw: projectionToSpw(precipitates),
  }
}

export function installWorkbench(
  target: FactshiftAppState = getSpwashiState()
): FactshiftWorkbenchAdapter {
  let latestRun: FactshiftWorkbenchRun | null = null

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
  }

  target.workbench = adapter
  return adapter
}
