// The shortcut list's indicators, and its rebuild. A row's title can follow
// state (an end state like "link force off") and a row can come and go (only
// listed while it has something to act on), so after any shortcut runs, from
// a tap or a key, the list is rebuilt; a word or number mark is repainted.

type StateReader = () => boolean | string;

const readers = new Map<HTMLButtonElement, StateReader>();
let rerender: (() => void) | null = null;

export function setKeystrokeRerender(render: () => void): void {
  rerender = render;
}

export function registerKeystrokeState(button: HTMLButtonElement, state: StateReader): void {
  readers.set(button, state);
  paint(button, state);
}

export function clearKeystrokeStates(): void {
  readers.clear();
}

export function refreshKeystrokeStates(): void {
  if (rerender) {
    rerender();
    return;
  }
  for (const [button, state] of readers) {
    if (!button.isConnected) {
      readers.delete(button);
      continue;
    }
    paint(button, state);
  }
}

function paint(button: HTMLButtonElement, state: StateReader): void {
  const value = state();
  const mark = button.querySelector<HTMLElement>('.keystroke-state');
  if (typeof value === 'boolean') {
    button.setAttribute('aria-pressed', String(value));
    if (mark) mark.textContent = value ? 'on' : 'off';
    return;
  }
  if (mark) mark.textContent = value;
}
