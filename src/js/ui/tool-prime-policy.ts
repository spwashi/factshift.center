// A tile's shortcut repeats an operation, not navigation or a guarded choice.
// Explicit seats keep a new button from silently becoming a repeat action.
const NODE_REPEATS = new Set([
  'select-all', 'select-none', 'select-opposite', 'select-neighbors', 'select-region',
  'arrange-stay', 'arrange-let-go', 'arrange-together', 'arrange-row', 'arrange-column', 'arrange-ring',
  'arrange-flip-vertical', 'arrange-flip-horizontal',
]);

export interface RepeatCandidate {
  mode: string;
  action?: string;
  swatch?: boolean;
  reflex?: boolean;
  guarded?: boolean;
}

export function canRepeatToolControl(candidate: RepeatCandidate): boolean {
  if (candidate.guarded) return false;
  if (candidate.mode === 'color') return candidate.swatch === true;
  if (candidate.mode === 'reflex') return candidate.reflex === true;
  if (candidate.mode === 'node') return NODE_REPEATS.has(candidate.action ?? '');
  return false;
}
