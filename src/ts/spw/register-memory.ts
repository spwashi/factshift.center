// Which registers the canvas draws when a run holds more than it has room for:
// the ones the runtime's memory policy would keep. The policy is passed in
// (workbench-runtime.ts gives the runtime's own isProtectedKey and
// evictionScore), so this stays pure.

export interface RegisterMemoryPolicy<K, E> {
  /** Kept whatever the budget: the focus, the default ", history 0–9, marks. */
  isProtected(key: K): boolean
  /** Higher is the better candidate to drop. */
  evictionScore(entry: E): number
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
