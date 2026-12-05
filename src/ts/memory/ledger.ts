// What happened this visit, in order: one entry each time a tool changed the
// canvas (a run, a filter kept, a rewrite, an arrangement, a reflex, a take
// back). The debug tool reads it as its "happened" face; "kept" is the residue
// these leave (catalog.ts). A run keeps its stages only while the Spw window's
// switch says steps, so the trace switch is how much each run leaves here.
//
// Pure: the visit's one ledger lives in ui/effect-ledger.ts.

export interface LedgerStage {
  stage: string
  delta: string
}

export interface LedgerEntry {
  at: number
  /** The tool it happened in, by mode id (spw, filter, node…). */
  tool: string
  said: string
  /** A run's stages, kept while steps are chosen. */
  stages?: LedgerStage[]
}

export interface Ledger {
  record(entry: LedgerEntry): void
  /** Newest first. */
  entries(): readonly LedgerEntry[]
}

export const LEDGER_LIMIT = 40

export function createLedger(limit = LEDGER_LIMIT): Ledger {
  const kept: LedgerEntry[] = []
  return {
    record(entry) {
      const last = kept[0]
      // A press said twice in a row is one thing that happened.
      if (last && last.tool === entry.tool && last.said === entry.said && !entry.stages) return
      kept.unshift(entry)
      if (kept.length > limit) kept.length = limit
    },
    entries: () => kept,
  }
}

const clip = (text: string, most = 48) => (text.length > most ? `${text.slice(0, most - 1)}…` : text)

interface RunLike {
  source: string
  result: { success: boolean; issues?: readonly unknown[] }
  precipitates: ReadonlyArray<{ stage: unknown; delta?: unknown }>
}

/** A run as a ledger entry: its line and issues, and its stages when steps are chosen. */
export function runEntry(run: RunLike, withStages: boolean, at = Date.now()): LedgerEntry {
  const issues = run.result.issues?.length ?? 0
  const said = `ran ${clip(run.source.trim().split('\n')[0] ?? '')}${issues ? ` · ${issues} issue${issues === 1 ? '' : 's'}` : ''}`
  const entry: LedgerEntry = { at, tool: 'spw', said }
  if (withStages) entry.stages = run.precipitates.map(item => ({ stage: String(item.stage), delta: String(item.delta ?? '') }))
  return entry
}

/** How long ago, in a word or two. */
export function agoOf(at: number, now = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - at) / 1000))
  if (seconds < 45) return 'now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min`
  return `${Math.round(minutes / 60)} h`
}
