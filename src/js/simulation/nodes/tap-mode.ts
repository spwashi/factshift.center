// What a tap on a node does: selects it (the default), or names it, opening
// its title to type in at once; in names, Enter and Tab walk on to the next
// title (editable-node.ts). The reflex panel's motion card switches it, and
// this browser keeps the choice; the body says which, so titles can show it.
export type TapMode = 'selects' | 'names';

const KEY = 'factshift.tap';
let mode: TapMode = (() => {
  try {
    return localStorage.getItem(KEY) === 'names' ? 'names' : 'selects';
  } catch {
    return 'selects';
  }
})();

const mark = () => {
  if (document.body) document.body.dataset.tapMode = mode;
};

// Said on the body from the start, so titles read as editable after a reload.
if (typeof document !== 'undefined') {
  if (document.body) mark();
  else document.addEventListener('DOMContentLoaded', mark, { once: true });
}

export const getTapMode = (): TapMode => {
  mark();
  return mode;
};

export function toggleTapMode(): TapMode {
  mode = mode === 'selects' ? 'names' : 'selects';
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    // A private window keeps nothing; the choice holds for this visit.
  }
  mark();
  return mode;
}
