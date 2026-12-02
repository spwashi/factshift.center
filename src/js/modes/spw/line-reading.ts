// The Spw prompt answers the line at the caret with one quiet line, only
// when there is something worth saying: the bond when two expressions join,
// the words the canvas already holds (each one a way to the node), or that no
// slot reads it. The slots themselves are on the canvas and in the heading's
// form; repeating them here was noise. It uses the slot reader the canvas
// lays out (line-anatomy.ts), so the prompt and the canvas agree.
import { initEndingComparison } from "./ending-comparison";
import { compoundOf, partsOf, readLineSlots } from "./line-anatomy";
import { showSpwPrint } from "./line-format";
import { formOf as statementForm } from "./line-forms";
import { getAllNodes } from "../../simulation/nodes/data/selectors/multiple";

const READ_DELAY_MS = 150;

type Field = HTMLInputElement | HTMLTextAreaElement;

function lineAtCaret(field: Field): string {
  const text = field.value;
  const at = field.selectionStart ?? text.length;
  const start = text.lastIndexOf("\n", at - 1) + 1;
  const end = text.indexOf("\n", at);
  return text.slice(start, end === -1 ? undefined : end).trim();
}

/** Whether any slot or top-level form reads the expression. */
function isRead(expression: string): boolean {
  const form = statementForm(expression);
  if (form.kind === "path" || form.kind === "set") return true;
  const slots = readLineSlots(expression);
  return Boolean(slots.word || slots.mode || slots.body || slots.scene || slots.concept);
}

/** The bare words a line names, for matching against what the canvas holds. */
function wordsOf(expression: string): string[] {
  const form = statementForm(expression);
  if (form.kind === "path" || form.kind === "set") return form.items.flatMap(wordsOf);
  const slots = readLineSlots(expression);
  return [slots.word, slots.mode, slots.scene, slots.concept, ...(slots.body ? partsOf(slots.body) : [])]
    .map(word => word.trim())
    .filter(word => word && !/[{}[\]()<>]/.test(word));
}

function canvasWords(): Set<string> {
  return new Set(getAllNodes()
    .map(node => String(node.name ?? "").replace(/^[<(]|[>)]$/g, "").trim())
    .filter(Boolean));
}

/** The node a canvas word names, to go to it. */
function nodeGroupFor(word: string): HTMLElement | null {
  for (const group of document.querySelectorAll<HTMLElement>("g.node-group[data-node-name]")) {
    const name = (group.dataset.nodeName ?? "").replace(/^[<(]|[>)]$/g, "").trim();
    if (name === word) return group;
  }
  return null;
}

/**
 * The prompt's form, said in plain words beside the window's name: nothing for
 * one line (the ground), "two joined" for two expressions bonded, "n lines"
 * for more than one, "not read" when no slot reads it.
 */
function formOf(field: Field, line: string, read: boolean): string {
  const lines = field.value.split("\n").filter(text => text.trim()).length;
  if (!lines) return "";
  if (lines > 1) return "lines";
  if (!read) return "unread";
  return compoundOf(line) ? "join" : "line";
}

function renderForm(field: Field, line: string, read: boolean): void {
  const heading = document.querySelector<HTMLElement>("[data-role=spw-form]");
  if (!heading) return;
  const form = formOf(field, line, read);
  // One line is the ground and says nothing; the rest say what the prompt holds.
  heading.textContent = form === "lines" ? `${field.value.split("\n").filter(text => text.trim()).length} lines` : form === "join" ? "two joined" : form === "unread" ? "not read" : "";
}

export function renderLineReading(field: Field): void {
  // Clear exists only while there is something to clear.
  const clear = document.querySelector<HTMLElement>('[data-action="clear-spw-prompt"]');
  if (clear) clear.hidden = !field.value.trim();
  const reading = document.querySelector<HTMLElement>("#spw-reading");
  if (!reading) return;
  const line = lineAtCaret(field);
  reading.replaceChildren();
  if (!line) {
    renderForm(field, line, false);
    return;
  }

  const compound = compoundOf(line);
  const sides = compound ? [compound.left, compound.right] : [line];
  const read = sides.some(isRead);
  const say = (text: string) => reading.append(document.createTextNode(text));

  if (compound) say(`${compound.mark} ${compound.bond}`);
  const held = canvasWords();
  const echoes = [...new Set(sides.flatMap(wordsOf))].filter(word => held.has(word));
  if (echoes.length) {
    if (compound) say(" · ");
    say("on the canvas: ");
    echoes.forEach((word, index) => {
      if (index) say(" ");
      const go = reading.appendChild(document.createElement("button"));
      go.type = "button";
      go.textContent = word;
      go.title = `Go to ${word} on the canvas`;
      go.onclick = () => nodeGroupFor(word)?.focus({ preventScroll: true });
    });
  }
  renderForm(field, line, read);
}

/** Read the line at the caret as it changes; wired once per field. */
export function initLineReading(field: Field): void {
  if (field.dataset.readingWired) return;
  field.dataset.readingWired = "true";
  const updateEndings = initEndingComparison(() => lineAtCaret(field));
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      updateEndings();
      renderLineReading(field);
      if (!field.closest(".spw-line")?.hasAttribute("data-editing")) showSpwPrint();
    }, READ_DELAY_MS);
  };
  for (const type of ["input", "keyup", "click", "focus"]) field.addEventListener(type, schedule);
  renderLineReading(field);
}
