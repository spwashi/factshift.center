// A short note beside the handle, for a press whose tool has closed behind it
// (a reflex): what it did, for a moment, then gone. It sits past the lens on
// the side the lens opens toward, so it covers neither the handle nor the
// lens, and the page never reflows for it. The hold is ephemeral.ts.
import { expire } from './ephemeral';

let note: HTMLOutputElement | null = null;
let hide: ReturnType<typeof setTimeout> | undefined;

export function sayNearHandle(text: string): void {
  if (!note?.isConnected) {
    note = document.body.appendChild(document.createElement('output'));
    note.id = 'handle-said';
    note.setAttribute('aria-live', 'polite');
  }
  note.textContent = text;
  note.dataset.shown = '';
  clearTimeout(hide);
  hide = expire(() => {
    if (note) delete note.dataset.shown;
  });
}
