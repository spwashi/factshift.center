// The look tray: what the canvas is laid on, the edge it has, and how its words
// are set, picked where they can be seen. The button at the corner is a sample
// of the look there is. It opens on every table in every frame; pointing at one
// draws the canvas in it until the pointer leaves, and a press keeps it.
//
// The tray is a popover, so Escape or a press on the canvas puts it away, and
// the camera counts it as a tool and shows the line beside it (camera.ts).
import { LOOK_CHOICES, LOOK_SAYS, inLook, readLook, sayLook, type Look, type LookChoice } from "../../ts/simulation/view/looks";
import { getHeldLine, currentStageHref, redrawHeldLine } from "../modes/spw/held-line";
import { lookNow, setFrameWord, setLayoutMode, setEdgesWord, setLinesWord, setMarksWord, setPatchworkWord, setSlipsWord, setTableWord, setTypeWord, tryLook } from "../modes/spw/reading";
import { notifyChanged } from "./canvas-settings";
import { buttonsIn, make, rove } from "./make";

// A pointer on its way somewhere is not asking to see everything it crosses.
const REST_MS = 90;
const SAID_MS = 1800;
/** The rows under the pictures, by the name each goes by. */
const ROWS: readonly [Exclude<LookChoice, "table" | "frame">, string][] = [["slips", "nodes"], ["edges", "edges"], ["patchwork", "patchwork"], ["lines", "lines"], ["type", "type"], ["layout", "layout"], ["marks", "marks"]];

let before: Look;

const tray = (): HTMLElement | null => document.querySelector("#look-tray");

/** Take a look, or part of one: what it does not say stays as it is. */
function wear(next: Partial<Look>): void {
  tryLook(null);
  const was = lookNow();
  if (next.table) setTableWord(next.table);
  if (next.frame) setFrameWord(next.frame);
  if (next.patchwork) setPatchworkWord(next.patchwork);
  if (next.edges) setEdgesWord(next.edges);
  if (next.lines) setLinesWord(next.lines);
  if (next.type) setTypeWord(next.type);
  if (next.slips) setSlipsWord(next.slips);
  if (next.layout) setLayoutMode(next.layout);
  if (next.marks) setMarksWord(next.marks);
  const now = lookNow();
  // These change where the words stand, so the line is laid out again.
  if ((["type", "layout", "marks"] as const).some(choice => was[choice] !== now[choice]) && getHeldLine()) redrawHeldLine();
  notifyChanged();
  show();
}

function pictures(): HTMLElement {
  const { table: tables, frame: frames } = LOOK_CHOICES;
  const grid = make("div", { className: "look-pictures", label: "Table and frame" });
  grid.setAttribute("role", "group");
  for (const [row, frame] of frames.entries()) {
    grid.append(make("span", { title: LOOK_SAYS.frame[frame] }, frame));
    for (const table of tables) {
      const picture = make("button", { data: { word: table, frame }, label: `${table}, ${frame}`, title: `${LOOK_SAYS.table[table]}. ${LOOK_SAYS.frame[frame]}.` });
      // Each table's name is printed on it, once, in its own ink.
      if (!row) picture.append(table);
      picture.onclick = () => wear({ table, frame });
      grid.append(picture);
    }
  }
  rove(grid, tables.length);
  let resting: ReturnType<typeof setTimeout> | undefined;
  const lookOf = (target: EventTarget | null) => {
    const { word, frame } = (target as HTMLElement).dataset;
    return { ...lookNow(), ...readLook(`${word}.${frame}`) };
  };
  const putBack = () => {
    clearTimeout(resting);
    tryLook(null);
  };
  grid.addEventListener("pointerover", event => {
    clearTimeout(resting);
    if (event.pointerType === "touch" || !(event.target instanceof HTMLButtonElement)) return;
    const { target } = event;
    resting = setTimeout(() => tryLook(lookOf(target)), REST_MS);
  });
  grid.addEventListener("pointerleave", putBack);
  grid.addEventListener("focusin", event => {
    if ((event.target as Element).matches(":focus-visible")) tryLook(lookOf(event.target));
  });
  grid.addEventListener("focusout", putBack);
  return grid;
}

function words([choice, name]: (typeof ROWS)[number]): HTMLElement {
  const says = LOOK_SAYS[choice] as Readonly<Record<string, string>>;
  const row = make("div", { className: "look-words", data: { choice }, label: name }, make("span", {}, name),
    make("div", {}, ...LOOK_CHOICES[choice].map(word => make("button", { data: { word }, title: says[word], onclick: () => wear(readLook(word)) }, word))));
  row.setAttribute("role", "group");
  rove(row);
  return row;
}

function foot(): HTMLElement {
  const link = make("button", { className: "look-link", title: "Copy an address that draws this line in this look" }, make("b", {}), make("small", {}));
  link.setAttribute("aria-live", "polite");
  let said: ReturnType<typeof setTimeout> | undefined;
  link.onclick = async () => {
    const address = inLook(currentStageHref(), lookNow());
    let what = "copied";
    try {
      await navigator.clipboard.writeText(address);
    } catch {
      history.replaceState(history.state, "", address);
      what = "it is in the address bar";
    }
    clearTimeout(said);
    link.dataset.said = what;
    show();
    said = setTimeout(() => {
      delete link.dataset.said;
      show();
    }, SAID_MS);
  };
  const back = make("button", { className: "look-back", onclick: () => wear(before) });
  return make("div", { className: "look-foot" }, link, back);
}

/** Say the look there is, in the tray and on the button that opens it. */
function show(): void {
  const now = lookNow();
  document.querySelector("#look-open")?.setAttribute("aria-label", `table and frame: ${now.table}, ${now.frame}, ${now.slips} nodes, ${now.edges} edges`);
  const open = tray();
  if (!open?.childElementCount) return;
  for (const group of open.querySelectorAll<HTMLElement>("[role=group]")) {
    const word = now[(group.dataset.choice ?? "table") as LookChoice];
    for (const button of buttonsIn(group)) {
      const isOn = button.dataset.word === word && (button.dataset.frame ?? now.frame) === now.frame;
      button.setAttribute("aria-pressed", String(isOn));
      button.tabIndex = isOn ? 0 : -1;
    }
  }
  // Its words change and its parts stay, or a press begun on one would end on nothing.
  const link = open.querySelector<HTMLElement>(".look-link")!;
  link.querySelector("b")!.textContent = link.dataset.said ?? "copy link";
  link.querySelector("small")!.textContent = `?look=${sayLook(now)}`;
  const back = open.querySelector<HTMLElement>(".look-back")!;
  back.hidden = sayLook(before) === sayLook(now);
  back.textContent = `back to ${sayLook(before)}`;
}

/** Open it from somewhere other than its button. */
export function openLooks(): void {
  tray()?.showPopover();
}

export function initLookTray(): void {
  const open = tray();
  const button = document.querySelector<HTMLElement>("#look-open");
  if (!open || !button || open.childElementCount) return;
  before = lookNow();
  const studio = make("button", {
    className: "look-studio",
    title: "Try glass nodes and brass edges on a framed charcoal table",
    onclick: () => wear({ table: "focus", frame: "mat", slips: "glass", edges: "brass", layout: "auto" }),
  }, "Glass studio");
  open.append(studio, pictures(), ...ROWS.map(words), foot());
  // Its keys are its own: the page's arrows walk the canvas, and its Escape puts a tool away.
  open.addEventListener("keydown", event => {
    event.stopPropagation();
    if (event.key !== "Escape") return;
    event.preventDefault();
    open.hidePopover();
  });
  open.addEventListener("beforetoggle", event => {
    if ((event as ToggleEvent).newState !== "open") return;
    before = lookNow();
    show();
  });
  open.addEventListener("toggle", event => {
    const isOpen = (event as ToggleEvent).newState === "open";
    document.body.toggleAttribute("data-looks", isOpen);
    if (isOpen) open.querySelector<HTMLElement>(".look-pictures [aria-pressed=true]")?.focus({ preventScroll: true });
    else tryLook(null);
  });
  // A choice made elsewhere: the feel card, a settings line, the empty table.
  new MutationObserver(show).observe(document.body, { attributes: true, attributeFilter: ["data-table", "data-frame", "data-type", "data-layout", "data-slips", "data-marks", "data-patchwork", "data-lines", "data-edges"] });
  show();
}
