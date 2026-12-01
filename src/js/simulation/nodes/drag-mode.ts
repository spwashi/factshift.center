// What a node's drag does: links (letting go on a node links to it, and a
// node of the held line dropped in a container changes the line), or moves
// (the drag is physics only: a node is placed where it is let go, or thrown).
// The reflex panel's motion card switches it; this browser keeps the choice.
// Until someone chooses, a finger arranges and a pointer joins: a finger
// has no precise drop, and the two-tap is its join.
export type DragMode = 'links' | 'moves';

const KEY = 'factshift.drag';
let explicit = false;
let mode: DragMode = (() => {
  try {
    const stored = localStorage.getItem(KEY);
    if (stored === 'moves' || stored === 'links') {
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
  if (mode !== 'links') return false;
  if (fromFinger && !explicit) return false;
  return true;
}

export function toggleDragMode(): DragMode {
  mode = mode === 'links' ? 'moves' : 'links';
  explicit = true;
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    // A private window keeps nothing; the choice holds for this visit.
  }
  return mode;
}
