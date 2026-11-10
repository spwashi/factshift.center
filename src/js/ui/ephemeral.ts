// A lean that expires: toward something, for a while, and then gone unless a
// keep wrote it (depiction-frames ephemeral_bias). The duration is the
// stylesheet's --ephemeral-hold, so the note and the token name one hold.
const FALLBACK_MS = 2400;

/** How long a lean stays on screen before it leaves. */
export function ephemeralMs(): number {
  if (typeof document === 'undefined') return FALLBACK_MS;
  const raw = getComputedStyle(document.documentElement).getPropertyValue('--ephemeral-hold').trim();
  const ms = raw.endsWith('ms') ? Number.parseFloat(raw) : raw.endsWith('s') ? Number.parseFloat(raw) * 1000 : Number.NaN;
  return Number.isFinite(ms) && ms > 0 ? ms : FALLBACK_MS;
}

/** Run `clear` when the lean's hold is over. */
export function expire(clear: () => void): ReturnType<typeof setTimeout> {
  return setTimeout(clear, ephemeralMs());
}
