// The Spw prompt reads its line back while it is written: each slot named for
// what it holds, the bond when two expressions join, the words the canvas
// already holds, and anything no slot read. It is the same slot reader the
// canvas lays out (line-anatomy.ts), so the prompt and the canvas agree.
import { compoundOf, partsOf, readLineSlots } from "./line-anatomy";
import { getAllNodes } from "../../simulation/nodes/data/selectors/multiple";

const BOND_NAMES: Record<string, string> = { "~": "induct", "^": "project", "&": "subject", "@": "perspective" };
const READ_DELAY_MS = 150;

type Field = HTMLInputElement | HTMLTextAreaElement;

function lineAtCaret(field: Field): string {
  const text = field.value;
  const at = field.selectionStart ?? text.length;
  const start = text.lastIndexOf("\n", at - 1) + 1;
  const end = text.indexOf("\n", at);
  return text.slice(start, end === -1 ? undefined : end).trim();
}

/** One expression's slots as rows of (slot, value), in reading order. */
function slotRows(expression: string): Array<[string, string]> {
  const slots = readLineSlots(expression);
  const rows: Array<[string, string]> = [];
  if (slots.charge) rows.push(["charge", slots.charge]);
  if (slots.word) rows.push(["word", slots.word]);
  if (slots.mode) rows.push(["mode", `[${slots.mode}]`]);
  if (slots.body) rows.push(["definition", partsOf(slots.body).join(" · ")]);
  if (slots.scene) rows.push(["scene", `(${slots.scene})`]);
  if (slots.concept) rows.push(["concept", `<${slots.concept}>`]);
  return rows;
}

/** The bare words a line names, for matching against what the canvas holds. */
function wordsOf(expression: string): string[] {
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

function appendRows(list: HTMLDListElement, rows: Array<[string, string]>): void {
  for (const [slot, value] of rows) {
    const term = list.appendChild(document.createElement("dt"));
    term.textContent = slot;
    const detail = list.appendChild(document.createElement("dd"));
    detail.textContent = value;
    detail.dataset.slot = slot;
  }
}

export function renderLineReading(field: Field): void {
  const reading = document.querySelector<HTMLElement>("#spw-reading");
  if (!reading) return;
  const line = lineAtCaret(field);
  reading.replaceChildren();
  reading.hidden = !line;
  if (!line) return;

  const compound = compoundOf(line);
  const sides = compound ? [compound.left, compound.right] : [line];
  const list = reading.appendChild(document.createElement("dl"));
  sides.forEach((side, index) => {
    if (index === 1 && compound) appendRows(list, [["bond", `${compound.mark} ${BOND_NAMES[compound.mark] ?? "join"}`]]);
    appendRows(list, slotRows(side));
  });

  const held = canvasWords();
  const echoes = [...new Set(sides.flatMap(wordsOf))].filter(word => held.has(word));
  if (echoes.length) appendRows(list, [["on the canvas", echoes.join(" · ")]]);
  if (!list.querySelector("dd[data-slot]:not([data-slot='on the canvas'])")) {
    appendRows(list, [["unread", line]]);
  }
}

/** Read the line at the caret as it changes; wired once per field. */
export function initLineReading(field: Field): void {
  if (field.dataset.readingWired) return;
  field.dataset.readingWired = "true";
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => renderLineReading(field), READ_DELAY_MS);
  };
  for (const type of ["input", "keyup", "click", "focus"]) field.addEventListener(type, schedule);
  renderLineReading(field);
}
