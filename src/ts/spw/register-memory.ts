// Which registers the canvas draws when a run holds more than it has room for,
// and plain-English pressure/eviction summaries for Debug and Spw status bars.
// Kept pure so Node tests run without bundling the runtime.

export interface RegisterMemoryPolicy<K, E> {
  /** Kept whatever the budget: the focus, the default ", history 0–9, marks. */
  isProtected(key: K): boolean
  /** Higher is the better candidate to drop. */
  evictionScore(entry: E): number
}

export interface MemoryPressureLike {
  cells: number
  estimatedCost: number
  budget: { maxCost: number; maxCells?: number } | null
  overBudget: boolean
  evictableFacetCells?: number
}

export interface EvictionPlanLike {
  facetEvictions: ReadonlyArray<{ removedPhases: readonly string[] }>
  cellEvictions: readonly unknown[]
}

/**
 * Protected registers first, then the least evictable, up to `limit`. The kept
 * ones stay in the order the run wrote them, so the layout reads as the line does.
 */
export function keptRegisters<K, E>(
  entries: ReadonlyArray<readonly [K, E]>,
  limit: number,
  policy: RegisterMemoryPolicy<K, E>,
): Array<readonly [K, E]> {
  if (entries.length <= limit) return [...entries]
  return entries
    .map(([key, entry], order) => ({ order, kept: policy.isProtected(key), score: policy.evictionScore(entry) }))
    .sort((a, b) => Number(b.kept) - Number(a.kept) || a.score - b.score || a.order - b.order)
    .slice(0, Math.max(0, limit))
    .map(cell => cell.order)
    .sort((a, b) => a - b)
    .map(order => entries[order])
}

/** Compact human summary of a runtime MemoryPressureReport for Debug's "kept" face. */
export function formatMemoryPressure(report: MemoryPressureLike): string {
  const maxCells = report.budget?.maxCells
  const cells = maxCells ? `${report.cells} of ${maxCells}` : `${report.cells}`
  const parts = [cells]
  if (report.budget?.maxCost) {
    parts.push(`cost ${Math.round(report.estimatedCost)}/${report.budget.maxCost}`)
  }
  if (report.evictableFacetCells && report.evictableFacetCells > 0) {
    parts.push(`${report.evictableFacetCells} evictable`)
  }
  if (report.overBudget) parts.push('over budget')
  return parts.join(' · ')
}

/** Describe what an eviction plan actually dropped, or empty when within budget. */
export function formatEvictionSummary(plan: EvictionPlanLike | null | undefined): string {
  if (!plan) return ''
  const facets = plan.facetEvictions.reduce((sum, item) => sum + item.removedPhases.length, 0)
  const cells = plan.cellEvictions.length
  const parts: string[] = []
  if (facets > 0) parts.push(`${facets} ${facets === 1 ? 'facet' : 'facets'}`)
  if (cells > 0) parts.push(`${cells} ${cells === 1 ? 'cell' : 'cells'}`)
  return parts.length ? `trimmed ${parts.join(', ')}` : ''
}
