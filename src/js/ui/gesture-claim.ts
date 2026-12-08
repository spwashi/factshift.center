// A short move is a wobble until it crosses the line that would land it.
// The tap under that finger stands. A scrub that has left home is a gesture
// even when the finger comes back, so its release does not also tap.

/** How far below the header a pull to refresh may still begin, on empty stage. */
export const REFRESH_TOP_BAND = 64;

/** A downward swipe may refresh when it starts on the header, or in the band
 *  just under it on empty stage. A control, a side rail, or a node does not. */
export function refreshPullStarts(start: {
  clientY: number;
  stageTop: number;
  headerTop: number | null;
  headerBottom: number | null;
  onControl: boolean;
  onNode: boolean;
  inSvg: boolean;
  side: boolean;
}): boolean {
  if (start.onControl || start.side) return false;
  const inHeader = start.headerTop != null
    && start.headerBottom != null
    && start.clientY >= start.headerTop
    && start.clientY <= start.headerBottom;
  if (inHeader) return true;
  const bandTop = start.headerBottom ?? start.stageTop;
  const inBand = start.clientY >= bandTop && start.clientY <= bandTop + REFRESH_TOP_BAND;
  return inBand && start.inSvg && !start.onNode;
}

export function swallowsTap(claim: {
  pullCrossed: boolean;
  sideCrossed: boolean;
  scrubDeparted: boolean;
}): boolean {
  return claim.pullCrossed || claim.sideCrossed || claim.scrubDeparted;
}
