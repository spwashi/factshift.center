/** Keep a chosen stage on repaint, but choose the last stage of each new run. */
export function debugStage(previous: object | null, run: object, chosen: number, count: number): number {
  if (previous !== run || chosen < 0 || chosen >= count) return count - 1;
  return chosen;
}
