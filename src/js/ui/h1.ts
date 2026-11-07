import md5                           from "md5";
import {processPastedText}           from "../init/hotkeys/handlers/pasted-text";
import {setDocumentMode}             from "../modes";
import {processSpwInput}             from "../modes/spw/process-spw-input";
import {getIdentityPath}             from "../simulation/nodes/data/process";
import {acknowledgeSpwashiLonging}   from "../spwashi/callbacks";
import {getSpwashiEditor}            from "../spwashi/editor-state";
import {getNextUrlSearchParams}      from "../util/next-url";
import {parse}                       from "../vendor/spw/parser/parse.mjs";
import {compoundOf, readLineSlots}   from "../modes/spw/line-anatomy";
import {setHeldLine}                 from "../modes/spw/held-line";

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

// The title's own text. The heading also holds the title's editor (its form),
// so the text is set beside the form, never over it.
let titleText = '';

/** Show the hash of the title's text, and link it to the title's identity page. */
function showTitleHash(text: string): void {
  const md5Element = document.querySelector<HTMLAnchorElement>('#title-md5');
  if (!md5Element) return;
  const hash = md5(text);
  md5Element.innerText = hash.slice(0, 8);
  md5Element.href = getTypedIdentityPath(hash, text);
}

/**
 * Set the title's text (a held line sets it, held-line.ts) and its hash,
 * leaving the editor in the heading as it is.
 */
export function setTitleText(text: string): void {
  const header = document.querySelector<HTMLHeadingElement>('h1');
  if (!header) return;
  titleText = text;
  const form = header.querySelector('#h1-form');
  [...header.childNodes].filter(node => node !== form).forEach(node => node.remove());
  header.insertBefore(document.createTextNode(text), form);
  showTitleHash(text);
}

/** Whether typed text reads as a line of Spw, a slot or a join, to hold on the canvas. */
function readsAsLine(text: string): boolean {
  if (!text || text.length > 400) return false;
  const slots = readLineSlots(text);
  return Boolean(slots.body || slots.scene || slots.concept || slots.mode || compoundOf(text));
}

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

let hideTitleEditor: (() => void) | null = null;

/** Close the title's editor, if it is open, without moving focus to the title. */
export function closeTitleEditor(): void {
  hideTitleEditor?.();
}

export function initH1(): void {
  const h1 = document.querySelector<HTMLHeadingElement>('h1');
  if (!h1) {
    acknowledgeSpwashiLonging('wondering about h1');
    return;
  }
  const header = h1;

  titleText = titleText || header.innerText;
  if (!document.querySelector('#title-md5')) {
    acknowledgeSpwashiLonging('wondering about md5 element');
    return;
  }
  showTitleHash(titleText);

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
        void navigator.clipboard.writeText(titleText);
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
    lastPointer = '';
    changeTitleButton.click();
  };

  const form = document.createElement('form');
  form.id = 'h1-form';
  form.classList.add('h1-form', 'h1-form--hidden');
  const input = document.createElement('input');
  input.onpaste = (event: ClipboardEvent) => {
    const text = event.clipboardData?.getData('text/plain') ?? '';
    const result = processPastedText(text);
    if (result) {
      event.preventDefault();
    }
  };
  input.value = titleText;
  input.id = 'h1-input';
  input.autocomplete = 'off';
  form.appendChild(input);
  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.innerText = 'submit';
  form.appendChild(submit);
  header.appendChild(form);

  const sideEffects: HeaderSideEffects = {
    doFocusH1After: true,
    href:           null,
  };

  let isEditing = false;

  // A finger's tap opens the editor without raising a phone's keyboard: the
  // field takes focus only when it is tapped itself. A key or a mouse opens
  // it ready to type.
  let lastPointer = '';
  const notePointer = (event: PointerEvent) => {
    lastPointer = event.pointerType;
  };
  header.addEventListener('pointerdown', notePointer, true);
  changeTitleButton.addEventListener('pointerdown', notePointer, true);

  // Clicking the title selects its text, ready to be typed over: a key or a
  // mouse at once, a finger on its first tap into the field (the open itself
  // keeps the keyboard down). A click on the title while it is open selects again.
  let selectOnTap = false;
  const selectAll = () => input.setSelectionRange(0, input.value.length);

  function showForm(): void {
    if (isEditing) {
      input.focus();
      selectAll();
      return;
    }
    isEditing = true;
    input.value = titleText;
    form.classList.remove('h1-form--hidden');
    form.classList.add('h1-form--visible');
    selectOnTap = lastPointer === 'touch';
    if (!selectOnTap) {
      input.focus();
      selectAll();
    }
    document.addEventListener('click', outsideClickHandler);
  }

  input.addEventListener('click', () => {
    if (!selectOnTap) return;
    selectOnTap = false;
    selectAll();
  });

  function hideForm(focus = true): void {
    if (!isEditing) return;
    isEditing = false;
    selectOnTap = false;
    form.classList.remove('h1-form--visible');
    form.classList.add('h1-form--hidden');
    sideEffects.doFocusH1After = true;
    sideEffects.href = null;
    document.removeEventListener('click', outsideClickHandler);
    if (focus) {
      header.focus();
    }
  }

  function outsideClickHandler(event: MouseEvent): void {
    const target = event.target;
    if (target instanceof Node && header.contains(target)) {
      return;
    }
    hideForm(sideEffects.doFocusH1After);
  }

  submit.onclick = (event: MouseEvent) => {
    event.preventDefault();
    // A title typed as a line of Spw is held on the canvas, in place, as a
    // run in the Spw prompt holds it: the title, the address and the anatomy
    // follow, and what else is on the canvas stays.
    const typed = input.value.trim();
    if (readsAsLine(typed)) {
      setHeldLine(typed);
      hideForm(false);
      return;
    }
    getHeaderSideEffects(input, sideEffects);
    if (sideEffects.href) {
      window.location.href = sideEffects.href;
      return;
    }
    hideForm(sideEffects.doFocusH1After);
  };

  hideTitleEditor = () => {
    input.blur();
    hideForm(false);
  };

  function fillH1(): HTMLInputElement {
    showForm();
    return input;
  }
}
