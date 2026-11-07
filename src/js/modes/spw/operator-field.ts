// The operators as a field with a slider across it, as on spw.quest's /pivot.
// It opens from the line's front mark, a handle in the prompt's gutter where
// an operator goes. Scrubbing primes the line each operator would make of the
// prompt's line, shown before anything moves; Enter, a second tap on the same
// sigil, or use actualizes it. The line is then held on the canvas as a run
// holds it, the status keeps a * receipt (INTERACTION.md's primed and
// actualized pair), and the field closes back to the line.
import { editLine, readLineSlots } from "./line-slots";
import { getHeldLine } from "./held-line";

/** The twelve, in spw.quest's guide order, with the guide's words for each. */
export const OPERATORS = [
  { sigil: "~", name: "potential", reads: "Keep a path open without taking it." },
  { sigil: "?", name: "wonder", reads: "Open a question you can close again." },
  { sigil: "!", name: "action", reads: "Commit a move so its consequence can be seen." },
  { sigil: "*", name: "value", reads: "Mark what carries weight here." },
  { sigil: ".", name: "ground", reads: "Come back to the local default." },
  { sigil: "^", name: "ascension", reads: "Lift parts into one relation you can inspect." },
  { sigil: "#", name: "vibration", reads: "Name a structure so it can be found again." },
  { sigil: "@", name: "perspective", reads: "Say who is looking, and from where." },
  { sigil: "&", name: "subject", reads: "Name what the relation is about." },
  { sigil: "=", name: "configuration", reads: "Keep this here, under this name." },
  { sigil: "%", name: "measure", reads: "Compare, weigh, or level the field." },
  { sigil: "$", name: "substrate", reads: "Name what carries the charge: time, money, memory, attention." },
] as const;

const MARKS = /^[~?!*.^#@&=%$]+/;

/** The line with this operator in front of its word, replacing a mark already there; null for a frame or a line with no word. */
export function withFrontMark(line: string, sigil: string): string | null {
  const source = line.trim();
  if (!source || source.startsWith("#>")) return null;
  const bare = readLineSlots(source).word.replace(MARKS, "");
  if (!bare) return null;
  const next = editLine(source, [], (_target, slots) => {
    slots.word = `${sigil}${bare}`;
  });
  return readLineSlots(next).word === `${sigil}${bare}` ? next : null;
}

/** The operator already in front of a line's word, by its index, or -1. */
function markIndex(line: string): number {
  const mark = readLineSlots(line.trim()).word.match(MARKS)?.[0] ?? "";
  return OPERATORS.findIndex(op => op.sigil === mark);
}

export function initSpwOperatorField(
  field: HTMLInputElement | HTMLTextAreaElement,
  actualize: (line: string, receipt: string) => void,
): void {
  const root = document.querySelector<HTMLElement>("[data-role=spw-operator-field]");
  const slider = root?.querySelector<HTMLInputElement>("[data-role=spw-operator-slider]");
  const ticks = root?.querySelector<HTMLOListElement>("[data-role=spw-operator-ticks]");
  const primed = root?.querySelector<HTMLOutputElement>("[data-role=spw-operator-primed]");
  const go = root?.querySelector<HTMLButtonElement>("[data-action=spw-operator-actualize]");
  const front = document.querySelector<HTMLButtonElement>("[data-action=spw-operator-open]");
  if (!root || !slider || !ticks || !primed || !go || !front) return;

  slider.min = "0";
  slider.max = String(OPERATORS.length - 1);
  const tickButtons = OPERATORS.map((op, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = op.sigil;
    button.title = `${op.name}: ${op.reads}`;
    button.setAttribute("aria-label", op.name);
    button.dataset.index = String(index);
    return button;
  });
  ticks.replaceChildren(...tickButtons.map(button => {
    const item = document.createElement("li");
    item.append(button);
    return item;
  }));

  // The first line of the prompt, or the line held on the canvas when the prompt is empty.
  const source = (): string => field.value.split("\n").map(each => each.trim()).find(Boolean) || getHeldLine();
  let isPrimed = false;
  let next: string | null = null;

  const open = (on: boolean): void => {
    root.hidden = !on;
    front.setAttribute("aria-expanded", String(on));
    if (!on) isPrimed = false;
  };

  const render = (): void => {
    const line = source();
    const markable = withFrontMark(line, OPERATORS[0].sigil) !== null;
    const at = markIndex(line);
    if (!isPrimed && at >= 0) slider.value = String(at);
    const op = OPERATORS[Number(slider.value)];
    next = isPrimed && markable ? withFrontMark(line, op.sigil) : null;
    // The front mark: the line's own operator, the primed one while the field is open, or a ring where one would go.
    front.textContent = next ? op.sigil : at >= 0 ? OPERATORS[at].sigil : "\u25CC";
    front.dataset.marked = String(at >= 0);
    front.disabled = !markable;
    front.setAttribute("aria-label", at >= 0 ? `Operator before the word: ${OPERATORS[at].name}` : "Operator before the word");
    if (!markable && !root.hidden) open(false);
    slider.setAttribute("aria-valuetext", isPrimed ? `${op.sigil} ${op.name}` : "none primed");
    tickButtons.forEach((button, index) => {
      button.setAttribute("aria-pressed", String(isPrimed && index === Number(slider.value)));
    });
    root.dataset.primed = String(Boolean(next));
    go.disabled = !next;
    if (!next) {
      primed.replaceChildren();
      return;
    }
    const head = document.createElement("span");
    head.textContent = `${op.sigil} ${op.name} · ${op.reads.toLowerCase()}`;
    const code = document.createElement("code");
    code.textContent = next;
    primed.replaceChildren(head, code);
  };

  const fire = (): void => {
    if (!next) return;
    const op = OPERATORS[Number(slider.value)];
    const line = next;
    open(false);
    actualize(line, `* ${op.sigil} ${op.name}`);
    render();
  };

  slider.addEventListener("input", () => {
    isPrimed = true;
    render();
  });
  slider.addEventListener("keydown", event => {
    if (event.key === "Enter" && next) {
      event.preventDefault();
      fire();
    }
  });
  tickButtons.forEach((button, index) => button.addEventListener("click", () => {
    // A second tap on the primed sigil actualizes it; any other primes.
    if (isPrimed && Number(slider.value) === index) {
      fire();
      return;
    }
    slider.value = String(index);
    isPrimed = true;
    render();
  }));
  go.addEventListener("click", fire);
  front.addEventListener("click", () => {
    open(root.hidden);
    render();
    if (!root.hidden) slider.focus();
  });
  root.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    open(false);
    render();
    front.focus();
  });
  field.addEventListener("input", () => render());
  // The canvas can rewrite the held line while the prompt is empty: read it again on the way in.
  slider.addEventListener("focus", () => render());
  render();
}
