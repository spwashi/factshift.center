import {setDocumentMode}    from "../../modes";
import {initMainMenuToggle} from "../../ui/main-menu-toggle";
import {initHotkeyButtons}  from "../../ui/hotkey-buttons";
import {processPastedText}  from "./handlers/pasted-text";
import { ensureSpwashiInterface } from "../../spwashi/interface";
import { getSpwashiModeOrder } from "../../spwashi/navigation";
import {
  getSpwashiKeystrokeOptions,
  getSpwashiKeystrokeRevealOrder,
  setSpwashiKeystrokeOptions,
  setSpwashiKeystrokeRevealOrder,
} from "../../spwashi/ui";
import type { FactshiftKeystrokeOption } from "../../../ts/types/global";

function initKeystrokeHandlers(options: FactshiftKeystrokeOption[]): void {
  setSpwashiKeystrokeOptions(options);
}

function isTextInputTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement
  );
}

export function initKeystrokes() {
  const spwashi = ensureSpwashiInterface();
  initMainMenuToggle();
  setSpwashiKeystrokeRevealOrder(getSpwashiKeystrokeRevealOrder() || 0);

  function plainKeyHandler(key: string, event: KeyboardEvent): void {
    const shortKeys = new Map(
      getSpwashiModeOrder().map((reflex, index) => [
        String(index + 1),
        () => setDocumentMode(reflex, true, true),
      ]),
    );
    const activeElement = document.activeElement;

    if (isTextInputTarget(activeElement)) return;
    if (key === '/') {
      event.preventDefault();
      const h1 = document.querySelector<HTMLElement>('h1');
      h1?.click();
      return;
    }
    const shortKeyHandler = shortKeys.get(key);
    if (shortKeyHandler) {
      event.preventDefault();
      shortKeyHandler();
      return;
    }
    if (key === ' ') {
      // generateNodes(e.shiftKey ? current node queue count : 1);
    }
    switch (key) {
      case 'ArrowRight':
        spwashi.callbacks.arrowRight();
        break;
      case 'ArrowLeft':
        spwashi.callbacks.arrowLeft();
        break;
      case 'ArrowUp':
        spwashi.callbacks.arrowUp();
        break;
      case 'ArrowDown':
        spwashi.callbacks.arrowDown();
        break;
    }
  }

  document.addEventListener('paste', (event: ClipboardEvent) => {
    if (isTextInputTarget(event.target)) return;
    const clipboardText = event.clipboardData?.getData('text/plain') ?? '';
    return processPastedText(clipboardText);
  });
  document.addEventListener('keydown', (event: KeyboardEvent) => {
    const key = event.key;
    if (key === 'Escape') {
      setDocumentMode('');
    }

    if (event.shiftKey) return;

    if (event.metaKey || event.ctrlKey) {
      for (const option of getSpwashiKeystrokeOptions()) {
        if (key === option.shortcut && option.callback) {
          event.preventDefault();
          option.callback();
        }
      }
      return;
    }

    plainKeyHandler(key, event);
  });

  import('./keystrokes')
    .then(({initialKeyStrokeOptions}) => {
      setSpwashiKeystrokeOptions(initialKeyStrokeOptions);
      initHotkeyButtons();
      initKeystrokeHandlers(initialKeyStrokeOptions);
    })
}
