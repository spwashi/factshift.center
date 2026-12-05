// Canonical operator sigils keyed by tool mode name (aligned with OPERATORS.md / AGENTS.md).
export const MODE_SIGILS: Record<string, string> = {
  reflex: '!',
  color: '@',
  map: '~',
  filter: '?',
  node: '.',
  query: '#>',
  debug: '$',
  story: '^',
  spw: '&',
};

/** A tool's name in the menu, where it differs from its mode id (kept so old addresses open it). */
export const MODE_LABELS: Record<string, string> = {
  debug: 'remember',
};
