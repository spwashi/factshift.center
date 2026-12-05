// A tool's way back. Each tool that can take back its last change offers it
// here; a swipe ← on the tool's tile takes it back (tool-tiles.ts), as a
// swipe → takes what the tool has primed (tool-primed.ts). The node tool
// offers its undo, the map its rewrite's undo, the filter what its last keep
// removed. A take back is something that happened too (effect-ledger.ts).
import { recordEffect } from './effect-ledger';
import { sayNearHandle } from './handle-said';

export interface TakeBack {
  /** What would be taken back, as a noun: "row", "the rewrite". */
  name: string;
  /** Take it back; returns what it says it did. */
  act: () => string;
}

const offers = new Map<string, () => TakeBack | null>();

export function offerTakeBack(mode: string, read: () => TakeBack | null): void {
  offers.set(mode, read);
}

export const takeBackOf = (mode: string): TakeBack | null => offers.get(mode)?.() ?? null;

export function takeBack(mode: string): void {
  const back = takeBackOf(mode);
  if (!back) return;
  const said = back.act();
  recordEffect(mode, `took back ${back.name}`);
  sayNearHandle(`${mode} · ${said}`);
}
