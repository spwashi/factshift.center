// The operators as a row of keys under the line, the row itself the slider.
// One rule for every hand: a key primes (the line it would make shows in the
// line's box under its text, and the front mark turns to it), and the primed key
// pressed again actualizes it. A mouse primes by hovering, so one click acts;
// a finger taps twice, or slides along the row to prime each key it crosses;
// keys step with the arrows and act with Enter. Holding a key plays its
// operator on the word's node for as long as it is held. The key of the mark
// the line already has primes letting it go. Actualizing holds the line on
// the canvas as a run does, with a * receipt, and the window stays open for
// the next key (INTERACTION.md's primed and actualized pair).
import { editLine, readLineSlots } from "./line-slots";
import { getHeldLine, onHeldLine } from "./held-line";
import { OPERATORS } from "./operators";

export { OPERATORS };


const MARKS = /^[~?!*.^#@&=%$]+/;
const HOLD_MS = 320;

/** The line with this operator in front of its word ("" lets a mark go), replacing a mark already there; null for a frame or a line with no word. */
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

/** The held line's word on the canvas: the outermost word node. */
function wordNode(): SVGGElement | null {
  const words = [...document.querySelectorAll<SVGGElement>('g.node-group[data-node-kind="anatomy + word"]')];
  return words.sort((a, b) => (a.dataset.nodeId ?? "").length - (b.dataset.nodeId ?? "").length)[0] ?? null;
}

export function initSpwOperatorField(
  field: HTMLInputElement | HTMLTextAreaElement,
  actualize: (line: string, receipt: string) => void,
): void {
  const root = document.querySelector<HTMLElement>("[data-role=spw-operator-field]");
  const row = root?.querySelector<HTMLElement>("[data-role=spw-operator-keys]");
  const go = document.querySelector<HTMLButtonElement>("[data-action=spw-operator-actualize]");
  const said = go?.querySelector<HTMLElement>("[data-role=spw-operator-said]");
  const shown = go?.querySelector<HTMLElement>("[data-role=spw-operator-line]");
  const front = document.querySelector<HTMLButtonElement>("[data-action=spw-operator-open]");
  if (!root || !row || !go || !said || !shown || !front) return;

  const keys = OPERATORS.map((op, index) => {
    const key = document.createElement("button");
    key.type = "button";
    key.textContent = op.sigil;
    key.title = `${op.name}: ${op.reads}`;
    key.setAttribute("aria-label", op.name);
    key.dataset.index = String(index);
    key.tabIndex = index === 0 ? 0 : -1;
    return key;
  });
  row.replaceChildren(...keys);

  // The prompt follows the line on the canvas while it still says what the canvas holds.
  if (!field.value.trim() && getHeldLine()) {
    field.value = getHeldLine();
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }
  onHeldLine((line, before) => {
    const text = field.value.trim();
    if (document.activeElement !== field && (!text || text === before.trim())) {
      field.value = line;
      field.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });

  const source = (): string => field.value.split("\n").map(each => each.trim()).find(Boolean) || getHeldLine();
  let primed: number | null = null;
  let byHover = false;
  let next: string | null = null;

  const render = (): void => {
    const line = source();
    const markable = withFrontMark(line, OPERATORS[0].sigil) !== null;
    const at = markable ? markIndex(line) : -1;
    if (!markable) primed = null;
    const op = primed === null ? null : OPERATORS[primed];
    const lettingGo = primed !== null && primed === at;
    next = op ? withFrontMark(line, lettingGo ? "" : op.sigil) : null;

    keys.forEach((key, index) => {
      key.disabled = !markable;
      key.setAttribute("aria-pressed", String(index === primed));
      key.dataset.current = String(index === at);
    });
    front.textContent = op && next && !lettingGo ? op.sigil : at >= 0 ? OPERATORS[at].sigil : "◌";
    front.dataset.marked = String(at >= 0);
    front.dataset.primed = String(Boolean(next));
    front.disabled = !markable;
    root.dataset.primed = String(Boolean(next));

    go.disabled = !next;
    if (next && op) {
      said.textContent = lettingGo ? `let go of ${op.sigil} ${op.name}` : `${op.sigil} ${op.name} · ${op.reads.toLowerCase()}`;
      shown.textContent = next;
      go.setAttribute("aria-label", `Use ${next}`);
    } else {
      // At rest the preview is gone: the key's underline and the front mark say the line's own mark.
      said.textContent = "";
      shown.textContent = "";
      go.removeAttribute("aria-label");
    }
  };

  const prime = (index: number | null, hover = false): void => {
    primed = index;
    byHover = hover;
    render();
  };

  const fire = (): void => {
    if (!next || primed === null) return;
    const op = OPERATORS[primed];
    const lettingGo = primed === markIndex(source());
    const line = next;
    primed = null;
    actualize(line, lettingGo ? `* ${op.sigil} let go` : `* ${op.sigil} ${op.name}`);
    render();
  };

  // Holding a key plays its operator on the word's node until it is let go.
  let holdTimer: ReturnType<typeof setTimeout> | undefined;
  let played = false;
  let playing = false;
  const play = (index: number | null): void => {
    const node = wordNode();
    playing = index !== null;
    if (!node) return;
    if (index === null) delete node.dataset.operatorPlay;
    else node.dataset.operatorPlay = OPERATORS[index].name;
  };

  let pressed: number | null = null;
  const keyAt = (x: number, y: number): number | null => {
    const key = document.elementFromPoint(x, y)?.closest<HTMLButtonElement>("button");
    return key && key.parentElement === row && !key.disabled ? Number(key.dataset.index) : null;
  };

  row.addEventListener("pointerdown", event => {
    const index = keyAt(event.clientX, event.clientY);
    if (index === null) return;
    pressed = index;
    played = false;
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => {
      played = true;
      prime(pressed);
      play(pressed);
    }, HOLD_MS);
  });
  row.addEventListener("pointermove", event => {
    const index = keyAt(event.clientX, event.clientY);
    if (event.pointerType === "mouse" && !event.buttons) {
      // A mouse primes what it hovers, so one click acts.
      if (index !== null && index !== primed) prime(index, true);
      return;
    }
    // A press slid along the row primes each key it crosses, and plays it while held.
    if (pressed === null || index === null || index === pressed) return;
    pressed = index;
    clearTimeout(holdTimer);
    played = true;
    prime(index);
    if (playing) play(index);
  });
  const lift = (): void => {
    clearTimeout(holdTimer);
    if (playing) play(null);
    pressed = null;
  };
  row.addEventListener("pointerup", lift);
  row.addEventListener("pointercancel", lift);
  row.addEventListener("pointerleave", event => {
    if (event.pointerType === "mouse" && byHover && pressed === null) prime(null);
  });

  row.addEventListener("click", event => {
    const key = (event.target as Element | null)?.closest<HTMLButtonElement>("button");
    if (!key || key.parentElement !== row || key.disabled) return;
    // A hold or a slide primed already; its release is not a press.
    if (played) {
      played = false;
      return;
    }
    const index = Number(key.dataset.index);
    if (primed === index) fire();
    else prime(index);
  });

  row.addEventListener("keydown", event => {
    const key = (event.target as Element | null)?.closest<HTMLButtonElement>("button");
    if (!key) return;
    const index = Number(key.dataset.index);
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    // The row keeps its keys: the canvas's own Enter and arrows (a node's
    // superpower, a nudge) would otherwise take them from the document.
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      event.stopPropagation();
      if (primed === index) fire();
      else prime(index);
    } else if (step || event.key === "Home" || event.key === "End") {
      event.preventDefault();
      event.stopPropagation();
      const to = event.key === "Home" ? 0 : event.key === "End" ? keys.length - 1 : (index + step + keys.length) % keys.length;
      keys.forEach((each, at) => (each.tabIndex = at === to ? 0 : -1));
      keys[to].focus();
      prime(to);
    } else if (event.key === "Escape" && primed !== null) {
      event.preventDefault();
      event.stopPropagation();
      prime(null);
    }
  });

  go.addEventListener("click", fire);
  front.addEventListener("click", () => {
    // The front mark leads into the row at the line's own mark.
    const at = markIndex(source());
    const to = at >= 0 ? at : 0;
    keys.forEach((each, index) => (each.tabIndex = index === to ? 0 : -1));
    keys[to].focus();
  });
  field.addEventListener("input", () => {
    primed = null;
    render();
  });
  render();
}
