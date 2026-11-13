// Bounded session memory of what the person most recently touched, so edge
// scrubbing, tool returns, and contextual affordances follow recency of intent
// instead of static defaults. Every entry names its surface, cognitive family,
// and an Spw-shaped label for the scrub rail.

export type ActivationKind = 'hotkey' | 'mode' | 'control' | 'swatch' | 'script' | 'frame';

export interface ActivationEntry {
  kind: ActivationKind;
  id: string;
  family: string;
  label: string;
  spw: string;
  at: number;
}

export interface ActivationSnapshot {
  recentActivations: ActivationEntry[];
  lastFamily: string;
  lastMode: string;
  lastControlId: string;
  lastSwatch: number | null;
}

const TRAIL_LIMIT = 14;

let trail: ActivationEntry[] = [];
let lastFamily = '';
let lastMode = '';
let lastControlId = '';
let lastSwatch: number | null = null;

const listeners = new Set<(entries: readonly ActivationEntry[]) => void>();

function notify(): void {
  const view = trail as readonly ActivationEntry[];
  listeners.forEach(listener => listener(view));
}

/** Record an intentional interaction step (dedupes immediate identical repeats). */
export function recordActivation(entry: Omit<ActivationEntry, 'at'>): ActivationEntry {
  const stamped: ActivationEntry = { ...entry, at: Date.now() };
  if (entry.family && (entry.kind === 'hotkey' || entry.kind === 'control' || entry.kind === 'script')) {
    lastFamily = entry.family;
  }
  if (entry.kind === 'mode') {
    lastMode = entry.id;
  }
  if (entry.kind === 'control' || entry.kind === 'swatch') {
    lastControlId = entry.id;
  }
  if (entry.kind === 'swatch') {
    const parsed = Number.parseInt(entry.id.replace(/^\D+/, ''), 10);
    if (!Number.isNaN(parsed)) lastSwatch = parsed;
  }
  const withoutSame = trail.filter(existing => !(existing.kind === stamped.kind && existing.id === stamped.id));
  trail = [stamped, ...withoutSame].slice(0, TRAIL_LIMIT);
  notify();
  return stamped;
}

export const getActivationTrail = (): readonly ActivationEntry[] => trail;

export const getLastActivation = (kind?: ActivationKind): ActivationEntry | undefined =>
  kind ? trail.find(entry => entry.kind === kind) : trail[0];

export const getLastFamily = (): string => lastFamily;
export const getLastMode = (): string => lastMode;
export const getLastControlId = (): string => lastControlId;
export const getLastSwatch = (): number | null => lastSwatch;

export function getActivationSnapshot(): ActivationSnapshot {
  return {
    recentActivations: trail.map(entry => ({ ...entry })),
    lastFamily,
    lastMode,
    lastControlId,
    lastSwatch,
  };
}

export function clearActivationTrail(): void {
  trail = [];
  lastFamily = '';
  lastMode = '';
  lastControlId = '';
  lastSwatch = null;
  notify();
}

export function onActivation(listener: (entries: readonly ActivationEntry[]) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
