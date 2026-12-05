// The visit's one ledger of what happened (ts/memory/ledger.ts), and who is
// told when it grows: the debug tool's "happened" face. Tools record through
// here: a run (mode-spw.ts), a receipt (flow-yield.ts), an arrangement or
// selection (its receipt), the node tool's keep, bring back and empty
// (mode-direct.ts), a reflex (mode-reflex.ts), and a take back (tool-undo.ts).
import { createLedger, runEntry, type LedgerEntry } from "../../ts/memory/ledger";
import type { FactshiftWorkbenchRun } from "../../ts/types/global";

const ledger = createLedger();
const listeners = new Set<() => void>();

const tell = () => listeners.forEach(listener => listener());

export function recordEffect(tool: string, said: string): void {
  const text = said.trim();
  if (!text) return;
  ledger.record({ at: Date.now(), tool: tool || 'canvas', said: text });
  tell();
}

/** A run, with its stages when the Spw window's switch says steps. */
export function recordRun(run: FactshiftWorkbenchRun, withStages: boolean): void {
  ledger.record(runEntry(run, withStages));
  tell();
}

export const ledgerEntries = (): readonly LedgerEntry[] => ledger.entries();

export function onLedger(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
