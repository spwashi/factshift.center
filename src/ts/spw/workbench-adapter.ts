import { parse } from 'spw-workbench/parser'
import { runSpw } from 'spw-workbench/runtime'
import { getSpwashiState } from '../spwashi/state'

import type {
  FactshiftAppState,
  FactshiftWorkbenchAdapter,
  WorkbenchDiagnostics,
} from '../types/global'

function diagnosticsFromSource(source: string): WorkbenchDiagnostics {
  const result = parse(source)

  return {
    success: result.success,
    tokenCount: result.tokens.length,
    errorCount: result.errors.length,
    warningCount: result.warnings.length,
    durationMs: result.duration,
    lexProfile: result.lexProfile,
  }
}

export function installWorkbench(
  target: FactshiftAppState = getSpwashiState()
): FactshiftWorkbenchAdapter {
  const adapter: FactshiftWorkbenchAdapter = {
    parseForDiagnostics(source) {
      return diagnosticsFromSource(source)
    },
    runPipeline(source) {
      return runSpw(source)
    },
    summarize(source) {
      const diagnostics = diagnosticsFromSource(source)
      const runtime = runSpw(source)

      if (!runtime.success) {
        return diagnostics
      }

      return {
        ...diagnostics,
        registerCount: Object.keys(runtime.runtime.registers).length,
        traceCount: runtime.runtime.traces.length,
      }
    },
  }

  target.workbench = adapter
  return adapter
}
