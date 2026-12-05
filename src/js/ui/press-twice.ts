// A press that cannot be taken back asks first, on the button itself: the first
// press says what a second would do, and the second does it. It forgets the
// ask after a few seconds. No dialog, so nothing stops the page or a hand.
const SURE_MS = 4000;

/** True on the press that should act; false on the press that asks. */
export function pressedTwice(button: HTMLButtonElement, ask: string): boolean {
  if (button.dataset.sure === '1') {
    delete button.dataset.sure;
    if (button.dataset.face) button.textContent = button.dataset.face;
    return true;
  }
  button.dataset.face = button.textContent ?? '';
  button.dataset.sure = '1';
  button.textContent = ask;
  window.setTimeout(() => {
    if (!button.isConnected || button.dataset.sure !== '1') return;
    delete button.dataset.sure;
    button.textContent = button.dataset.face ?? '';
  }, SURE_MS);
  return false;
}
