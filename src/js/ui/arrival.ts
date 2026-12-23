// An empty table, and what can go on it: a blank slip that takes ordinary words
// (ts/spw/plain-words.ts), a few lines to pick up, and the five tables to lay
// them on. It is there while the canvas holds nothing and gone once something
// does. Whoever puts words down this way is told, once, what a word can do.
import { TABLES, TABLE_WORDS } from "../../ts/simulation/view/tables";
import { onStageChanged } from "../../ts/simulation/stage-mark";
import { FIRST_LINES, lineOfWords } from "../../ts/spw/plain-words";
import { getHeldLine, onHeldLine, setHeldLine } from "../modes/spw/held-line";
import { setTableWord, tableWord } from "../modes/spw/reading";
import { ensureSpwashiInterface } from "../spwashi/interface";

const NEXT = "Drag a word to move it, or onto another to link them. Double-tap one to rewrite it, or the table to write another.";
const NEXT_MS = 14000;

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, set: Partial<HTMLElementTagNameMap[K]>, ...inside: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const element = Object.assign(document.createElement(tag), set);
  element.append(...inside);
  return element;
};

let told = false;

/** What can be done now, under the words, until one of them is touched. */
function sayNext(): void {
  if (told) return;
  told = true;
  const note = make("p", { id: "arrival-next" }, NEXT);
  note.setAttribute("role", "status");
  document.querySelector("main")?.append(note);
  const done = () => {
    note.remove();
    clearTimeout(timer);
    document.removeEventListener("pointerdown", onTouch, true);
  };
  const timer = setTimeout(done, NEXT_MS);
  const onTouch = (event: Event) => {
    if ((event.target as Element | null)?.closest?.(".node-group, .region-group")) done();
  };
  document.addEventListener("pointerdown", onTouch, true);
}

function lay(line: string): void {
  if (!line) return;
  (document.activeElement as HTMLElement | null)?.blur?.();
  setHeldLine(line);
  sayNext();
}

function build(): HTMLFormElement {
  const words = make("input", { id: "arrival-words", type: "text", maxLength: 240, placeholder: "soil, rain, sun", autocomplete: "off", spellcheck: false });
  words.enterKeyHint = "go";
  const lines = make("div", { className: "arrival-lines" }, ...FIRST_LINES.map(line => {
    const at = line.indexOf("{");
    return make("button", { type: "button", onclick: () => lay(line) }, make("b", {}, line.slice(0, at)), line.slice(at));
  }));
  lines.setAttribute("role", "group");
  lines.setAttribute("aria-label", "Lines to pick up");
  const tables = make("div", { className: "arrival-tables" }, ...TABLES.map(table => {
    const button = make("button", { type: "button", title: `${table}: ${TABLE_WORDS[table].says}` });
    button.dataset.word = table;
    button.setAttribute("aria-label", table);
    button.onclick = () => setTableWord(table);
    return button;
  }));
  tables.setAttribute("role", "group");
  tables.setAttribute("aria-label", "The table");
  const form = make("form", { id: "arrival" },
    make("label", { htmlFor: "arrival-words" }, "Put some words on the table."),
    make("div", { className: "arrival-slip" }, words, make("button", { type: "submit" }, "lay out")),
    lines,
    tables,
  );
  form.onsubmit = event => {
    event.preventDefault();
    lay(lineOfWords(words.value) || FIRST_LINES[0]);
  };
  return form;
}

function showTable(): void {
  document.querySelectorAll<HTMLButtonElement>(".arrival-tables button").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.word === tableWord()));
  });
}

/** Set the table when it is empty, and clear it away when it is not. */
export function initArrival(): void {
  const follow = () => {
    const isEmpty = !getHeldLine() && !(ensureSpwashiInterface().nodes ?? []).length;
    const form = document.querySelector<HTMLFormElement>("#arrival");
    if (!isEmpty) form?.remove();
    else if (!form) {
      document.querySelector("main")?.append(build());
      showTable();
    }
  };
  onStageChanged(follow);
  onHeldLine(follow);
  // One chosen at the corner shows here too.
  new MutationObserver(showTable).observe(document.body, { attributes: true, attributeFilter: ["data-table"] });
  // A line in the address lands a moment after this runs; only an address without one starts empty.
  if (!/[?&](?:spw|identity|in|doFetch)=|#spw64=/.test(window.location.href)) follow();
}
