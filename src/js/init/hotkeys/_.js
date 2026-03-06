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

function initKeystrokeHandlers(options) {
  setSpwashiKeystrokeOptions(options);
}


export function initKeystrokes() {
  const spwashi = ensureSpwashiInterface();
  initMainMenuToggle();
  setSpwashiKeystrokeRevealOrder(getSpwashiKeystrokeRevealOrder() || 0);

  function plainKeyHandler(key, e) {
    const shortKeyEntries = getSpwashiModeOrder().map((reflex, i) => [i + 1, () => setDocumentMode(reflex, true, true)]);
    const shortKeys       = Object.fromEntries(shortKeyEntries);

    if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
    if (key === '/') {
      e.preventDefault();
      const h1 = document.querySelector('h1');
      h1.click();
      return;
    }
    if (shortKeys[key]) {
      e && e.preventDefault();
      shortKeys[key]();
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

  document.addEventListener('paste', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.target.tagName === 'TEXTAREA') return;
    const clipboardData = e.clipboardData || window.clipboardData;
    const clipboardText = clipboardData.getData('Text');
    return processPastedText(clipboardText);
  });
  document.addEventListener('keydown', (e) => {
    const key = e.key;
    if (key === 'Escape') {
      const el = document.querySelector('#mode-container :is(:focus)');
      setDocumentMode('');
    }

    if (e.shiftKey) return;

    if (e.metaKey || e.ctrlKey) {
      for (let option of getSpwashiKeystrokeOptions()) {
        if (key === option.shortcut) {
          e.preventDefault();
          option.callback();
        }
      }
      return;
    }

    plainKeyHandler(key, e);
  });

  import('./keystrokes')
    .then(({initialKeyStrokeOptions}) => {
      setSpwashiKeystrokeOptions(initialKeyStrokeOptions);
      initHotkeyButtons();
      initKeystrokeHandlers(initialKeyStrokeOptions);
    })
}
