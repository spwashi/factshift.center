// The shortcut list's indicators. Each toggle's button shows its state: on or
// off as aria-pressed, a word or number in a small mark beside the title. The
// list refreshes after any shortcut runs, from a tap or a key.

type StateReader = () => boolean | string;

const readers = new Map<HTMLButtonElement, StateReader>();

export function registerKeystrokeState(button: HTMLButtonElement, state: StateReader): void {
  readers.set(button, state);
  paint(button, state);
}

export function clearKeystrokeStates(): void {
  readers.clear();
}

export function refreshKeystrokeStates(): void {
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
