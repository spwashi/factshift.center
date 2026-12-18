// Links connects nodes, moves only places them, forms also edits the held line.
// Only forms reveals empty slots and accepts drops into them.
export type DragMode = 'links' | 'moves' | 'forms';

const KEY = 'factshift.drag';
let explicit = false;
let mode: DragMode = (() => {
  try {
    const stored = localStorage.getItem(KEY);
    if (stored === 'forms' || stored === 'moves' || stored === 'links') {
      explicit = true;
      return stored;
    }
  } catch {
    // A private window keeps nothing; the visit uses the pointer's default.
  }
  return 'links';
})();

export const getDragMode = (): DragMode => mode;

/** Whether letting go on another node draws a link. A finger, with no choice saved, arranges instead. Dropping into the line still follows the mode. */
export function linksNodesOnDrop(fromFinger: boolean): boolean {
  if (mode === 'moves') return false;
  if (fromFinger && !explicit) return false;
  return true;
}

export function toggleDragMode(): DragMode {
  mode = mode === 'links' ? 'moves' : mode === 'moves' ? 'forms' : 'links';
  explicit = true;
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    // A private window keeps nothing; the choice holds for this visit.
  }
  return mode;
}
