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
import {summarize}                   from "../modes/spw/line-summary";
import {setHeldLine}                 from "../modes/spw/held-line";
import { stageForTitle } from "./attention-stage";
import { dailiesForTitle } from "./attention-dailies";
import { isMutexTitle } from "./mutex-lines";
import { applyDomainNoveltyForTitle, submitDomainNovelty } from "./domain-enhancements";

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

// The title names the line; the line itself, its payload, stays whole in the
// corner box, the prompt, the address, the title's editor and a copy of the
// title, and it keys the hash and the kept frames. A line short enough to
// read at a glance is its own title. A longer one is its fractal summary at
// that width (line-summary.ts): its head always, then as much of its shape
// as fits, the deepest bodies folded to {…} first, so a still shows which
// slots the line fills (garden[care]{seed, …}(atlas)) where a cut said only
// that there was more. A title that is not a line of Spw is shown as written,
// up to TITLE_MOST.
const TITLE_WHOLE = 32;

// A title longer than a page can hold (a whole file's manifest held as one
// line ran to 54,233 characters) is said at that width too, line or not.
const TITLE_MOST = 400;

function headOf(text: string): string {
  const line = text.trim();
  if (line.length <= TITLE_WHOLE) return text;
  if (readsAsLine(line) || line.length > TITLE_MOST) return summarize(line, TITLE_WHOLE);
  return text;
}

/**
 * Set the title (a held line sets it, held-line.ts) and its hash, leaving
 * the editor in the heading as it is.
 */
export function setTitleText(text: string): void {
  const header = document.querySelector<HTMLHeadingElement>('h1');
  if (!header) return;
  titleText = text;
  const shown = headOf(text);
  header.dataset.payload = text;
  if (shown !== text) header.title = text;
  else header.removeAttribute('title');
  const form = header.querySelector('#h1-form');
  [...header.childNodes].filter(node => node !== form).forEach(node => node.remove());
  header.insertBefore(document.createTextNode(shown), form);
  // The tab and the browser's history name the line as the heading does: its
  // head and shape, not the whole payload (a file's manifest ran to 54,233
  // characters). The payload stays on the heading (data-payload) and in the address.
  document.title = shown;
  showTitleHash(text);
  // attention.productions as the title rolls the canvas into its viewfinder; another title lifts it.
  stageForTitle(text);
  // A shot sent from attention.productions plays as its dailies while one of its lines is held (attention-dailies.ts).
  dailiesForTitle(text);
  // mutex.buzz as the title reads the lock from mutex.buzz and holds what holds it now (mutex-feed.ts, loaded only then).
  if (isMutexTitle(text)) void import("./mutex-feed").then((feed) => feed.consumeMutex());
  // Peer ecosystem domains unlock their tooling profile and domain tokens cleanly.
  applyDomainNoveltyForTitle(text);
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

  // Clicking the title opens its editor with the text selected, ready to be
  // typed over, by any hand: a finger's tap raises the keyboard with it
  // selected (the creator, 2026-11-07). The selection is set again on the next
  // frame, since a touch's own release can collapse it. A click on the title
  // while it is open selects again.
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
    input.focus();
    selectAll();
    requestAnimationFrame(() => {
      if (isEditing && document.activeElement === input) selectAll();
    });
    document.addEventListener('click', outsideClickHandler);
  }

  function hideForm(focus = true): void {
    if (!isEditing) return;
    isEditing = false;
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
    if (submitDomainNovelty(typed, m => m.host !== 'attention.productions' && m.host !== 'mutex.buzz')) {
      hideForm(false);
      return;
    }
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
