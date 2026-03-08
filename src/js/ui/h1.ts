import md5                           from "md5";
import {processPastedText}           from "../init/hotkeys/handlers/pasted-text";
import {setDocumentMode}             from "../modes";
import {processSpwInput}             from "../modes/spw/process-spw-input";
import {getIdentityPath}             from "../simulation/nodes/data/process";
import {acknowledgeSpwashiLonging}   from "../spwashi/callbacks";
import {getSpwashiEditor}            from "../spwashi/editor-state";
import {getNextUrlSearchParams}      from "../util/next-url";
import {parse}                       from "../vendor/spw/parser/parse.mjs";

type HeaderSideEffects = {
  doFocusH1After: boolean
  href: string | null
};

type ParsedHeader = {
  identity?: string
};

const getTypedIdentityPath = getIdentityPath as (
  hash: string,
  title?: string,
  urlParams?: URLSearchParams,
) => string;

function getHeaderSideEffects(
  input: HTMLInputElement,
  sideEffects: HeaderSideEffects = {
    doFocusH1After: true,
    href:           null,
  },
): HeaderSideEffects | void {
  const text = input.value;
  const {nextDocumentMode, valueStrings} = processSpwInput(text);
  if (nextDocumentMode === 'spw') {
    sideEffects.doFocusH1After = false;
    sideEffects.href = null;
    const spwEditor = getSpwashiEditor();
    if (spwEditor) {
      spwEditor.value = valueStrings.join('\n');
    }
    setDocumentMode('spw', false, true);
    return sideEffects;
  }

  const processedInput = valueStrings.join('\n');
  if (!processedInput) {
    return;
  }

  const parsed = JSON.parse(JSON.stringify(parse(processedInput))) as ParsedHeader;
  const params = getNextUrlSearchParams();
  const identity = parsed.identity || text.trim();

  sideEffects.href = getTypedIdentityPath(md5(identity), identity, params);

  return sideEffects;
}

function initMainWonderButton(fillH1: () => HTMLInputElement): HTMLButtonElement {
  const mainWonderButton = document.querySelector<HTMLButtonElement>('#main-wonder-button')
    ?? document.createElement('button');
  mainWonderButton.type = 'button';
  mainWonderButton.onclick = (event: MouseEvent) => {
    event.stopPropagation();
    fillH1();
  };

  return mainWonderButton;
}

export function initH1(): void {
  const h1 = document.querySelector<HTMLHeadingElement>('h1');
  if (!h1) {
    acknowledgeSpwashiLonging('wondering about h1');
    return;
  }
  const header = h1;

  const currentText = header.innerText;
  const md5Element = document.querySelector<HTMLAnchorElement>('#title-md5');
  const currentLiteralHash = md5(currentText);
  if (!md5Element) {
    acknowledgeSpwashiLonging('wondering about md5 element');
    return;
  }
  md5Element.innerText = currentLiteralHash.slice(0, 8);
  md5Element.href = getTypedIdentityPath(currentLiteralHash, currentText);

  const changeTitleButton = initMainWonderButton(fillH1);

  header.tabIndex = 0;
  header.onclick = (event: MouseEvent) => {
    if (event.target !== header) {
      return;
    }
    event.stopPropagation();
    fillH1();
  };
  header.onkeydown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey) {
      if (event.key === 'c') {
        void navigator.clipboard.writeText(currentText);
      }
      if (event.key === 'v') {
        const input = fillH1();
        input.focus();
        input.select();
      }
      return;
    }
    if (event.key === 'Shift') {
      return;
    }
    if (event.target !== header) {
      return;
    }
    if (event.key === 'Tab') {
      return;
    }
    if (event.key === ' ') {
      event.preventDefault();
    }
    if (/\d/.test(event.key)) {
      return;
    }
    changeTitleButton.click();
  };

  let temporaryDocumentClickHandler: ((event: MouseEvent) => void) | undefined;

  function resetH1(focus = true): void {
    if (temporaryDocumentClickHandler) {
      document.removeEventListener('click', temporaryDocumentClickHandler);
    }
    header.innerText = currentText;
    if (focus) {
      header.focus();
    }
  }

  function fillH1(): HTMLInputElement {
    const form = document.createElement('form');
    const input = document.createElement('input');
    input.onpaste = (event: ClipboardEvent) => {
      const text = event.clipboardData?.getData('text/plain') ?? '';
      const result = processPastedText(text);
      if (result) {
        event.preventDefault();
      }
    };
    input.value = currentText;
    input.id = 'h1-input';
    input.autocomplete = 'off';
    form.appendChild(input);
    const submit = document.createElement('button');
    submit.type = 'submit';
    submit.innerText = 'submit';

    const sideEffects: HeaderSideEffects = {
      doFocusH1After: true,
      href:           null,
    };

    form.appendChild(submit);
    header.innerHTML = '';
    header.appendChild(form);
    input.focus();
    input.setSelectionRange(0, input.value.length);
    submit.onclick = (event: MouseEvent) => {
      event.preventDefault();
      getHeaderSideEffects(input, sideEffects);
      if (sideEffects.href) {
        window.location.href = sideEffects.href;
        return;
      }
      resetH1(sideEffects.doFocusH1After);
    };

    temporaryDocumentClickHandler = (event: MouseEvent) => {
      const target = event.target;
      if (target instanceof Node && header.contains(target)) {
        return;
      }
      resetH1(sideEffects.doFocusH1After);
    };
    submit.onblur = () => {
      resetH1(sideEffects.doFocusH1After);
    };

    document.addEventListener('click', temporaryDocumentClickHandler);
    return input;
  }
}
