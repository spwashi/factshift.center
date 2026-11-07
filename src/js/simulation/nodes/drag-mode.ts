// What a node's drag does: links (letting go on a node links to it, and a
// node of the held line dropped in a container changes the line), or moves
// (the drag is physics only: a node is placed where it is let go, or thrown).
// The reflex panel's motion card switches it; this browser keeps the choice.
export type DragMode = 'links' | 'moves';

const KEY = 'factshift.drag';
let mode: DragMode = (() => {
  try {
    return localStorage.getItem(KEY) === 'moves' ? 'moves' : 'links';
  } catch {
    return 'links';
  }
})();

export const getDragMode = (): DragMode => mode;

export function toggleDragMode(): DragMode {
  mode = mode === 'links' ? 'moves' : 'links';
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    // A private window keeps nothing; the choice holds for this visit.
  }
  return mode;
}
