// A short move is a wobble until it crosses the line that would land it.
// The tap under that finger stands. A scrub that has left home is a gesture
// even when the finger comes back, so its release does not also tap.

export function swallowsTap(claim: {
  pullCrossed: boolean;
  sideCrossed: boolean;
  scrubDeparted: boolean;
}): boolean {
  return claim.pullCrossed || claim.sideCrossed || claim.scrubDeparted;
}
