// The look tray: leads with the spatial/optical instrument (bench, oxblood
// bezel, round translucent discs, and structural veil) while keeping the
// photographic tables, patchwork quilts, and raked lines tucked inside an
// opt-in disclosure so every ?look= address stays reversible without crowding
// the instrument.
//
// The tray is a popover, so Escape or a press on the canvas puts it away, and
// the camera counts it as a tool and shows the line beside it (camera.ts).
import { LOOK_CHOICES, LOOK_SAYS, inLook, readLook, sayLook, type Look, type LookChoice } from "../../ts/simulation/view/looks";
import { PHOTO_TABLES } from "../../ts/simulation/view/tables";
import { CONTROL_DESCRIPTORS, formatSpwLabel, LOOK_POSTURES } from "../../ts/ui/control-grammar";
import { CONTRAST_CHOICES, DEPTH_CHOICES, LABELS_CHOICES, PALETTE_CHOICES, SCALE_CHOICES } from "../../ts/memory/settings-doc";
import { getHeldLine, currentStageHref, redrawHeldLine } from "../modes/spw/held-line";
import {
  containerLabelsShown,
  contrastMode,
  depthWord,
  layoutScale,
  lookNow,
  paletteMode,
  particlesOn,
  setContainerLabels,
  setContrastMode,
  setDepthWord,
  setEdgesWord,
  setFrameWord,
  setLayoutMode,
  setLayoutScale,
  setLinesWord,
  setMarksWord,
  setPaletteMode,
  setParticles,
  setPatchworkWord,
  setSlipsWord,
  setTableWord,
  setTypeWord,
  tryLook,
} from "../modes/spw/reading";
import { getPinchMode, setPinchMode, type PinchMode } from "../simulation/pinch";
import { notifyChanged } from "./canvas-settings";
import { buttonsIn, make, rove } from "./make";

// A pointer on its way somewhere is not asking to see everything it crosses.
const REST_MS = 90;
const SAID_MS = 1800;
/** Core instrument rows shown immediately when the look tray opens (Spw-native labels). */
const PRIMARY_ROWS: readonly [Exclude<LookChoice, "table">, string][] = [
  ["frame", formatSpwLabel(CONTROL_DESCRIPTORS.frame.sigil, CONTROL_DESCRIPTORS.frame.key)],
  ["slips", formatSpwLabel(CONTROL_DESCRIPTORS.slips.sigil, CONTROL_DESCRIPTORS.slips.key)],
];
/** Brace, layout, and typography combinatorics folded into one coherent disclosure. */
const FINE_ROWS: readonly [Exclude<LookChoice, "table">, string][] = [
  ["layout", formatSpwLabel(CONTROL_DESCRIPTORS.layout.sigil, CONTROL_DESCRIPTORS.layout.key)],
  ["edges", formatSpwLabel(CONTROL_DESCRIPTORS.edges.sigil, CONTROL_DESCRIPTORS.edges.key)],
  ["type", formatSpwLabel(CONTROL_DESCRIPTORS.type.sigil, CONTROL_DESCRIPTORS.type.key)],
  ["marks", formatSpwLabel(CONTROL_DESCRIPTORS.marks.sigil, CONTROL_DESCRIPTORS.marks.key)],
];
/** Demoted detour rows tucked inside the collapsed "Tables & textiles" disclosure. */
const DETOUR_ROWS: readonly [Extract<LookChoice, "patchwork" | "lines">, string][] = [
  ["patchwork", formatSpwLabel(CONTROL_DESCRIPTORS.patchwork.sigil, CONTROL_DESCRIPTORS.patchwork.key)],
  ["lines", formatSpwLabel(CONTROL_DESCRIPTORS.lines.sigil, CONTROL_DESCRIPTORS.lines.key)],
];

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

function presets(): HTMLElement {
  const strip = make("div", { className: "look-presets", label: "Instrument postures" },
    ...LOOK_POSTURES.map(posture => make("button", {
      data: { preset: posture.id },
      title: posture.title,
      onclick: () => wear(posture.patch),
    }, formatSpwLabel(posture.sigil, posture.key))),
  );
  strip.setAttribute("role", "group");
  rove(strip);
  return strip;
}

function pictures(): HTMLElement {
  const { frame: frames } = LOOK_CHOICES;
  const grid = make("div", { className: "look-pictures", label: "Photographic tables and frames" });
  grid.setAttribute("role", "group");
  for (const [row, frame] of frames.entries()) {
    grid.append(make("span", { title: LOOK_SAYS.frame[frame] }, frame));
    for (const table of PHOTO_TABLES) {
      const picture = make("button", { data: { word: table, frame }, label: `${table}, ${frame}`, title: `${LOOK_SAYS.table[table]}. ${LOOK_SAYS.frame[frame]}.` });
      // Each table's name is printed on it, once, in its own ink.
      if (!row) picture.append(table);
      picture.onclick = () => wear({ table, frame });
      grid.append(picture);
    }
  }
  rove(grid, PHOTO_TABLES.length);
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

function words([choice, name]: readonly [Exclude<LookChoice, "table">, string]): HTMLElement {
  const says = LOOK_SAYS[choice] as Readonly<Record<string, string>>;
  const row = make("div", { className: "look-words", data: { choice }, label: name }, make("span", {}, name),
    make("div", {}, ...LOOK_CHOICES[choice].map(word => make("button", { data: { word }, title: says[word], onclick: () => wear(readLook(word)) }, word))));
  row.setAttribute("role", "group");
  rove(row);
  return row;
}

function readingRow<T extends string>(
  key: string,
  label: string,
  options: readonly T[],
  titles: Readonly<Record<string, string>>,
  onPick: (value: T) => void,
  redraw = false,
): HTMLElement {
  const row = make("div", { className: "look-words", data: { readingGroup: key }, label },
    make("span", {}, label),
    make("div", {}, ...options.map(word => make("button", {
      data: { word },
      title: titles[word] ?? `${label}: ${word}`,
      onclick: () => {
        onPick(word);
        if (redraw && getHeldLine()) redrawHeldLine();
        notifyChanged();
        show();
      },
    }, word))),
  );
  row.setAttribute("role", "group");
  rove(row);
  return row;
}

function pinchRow(): HTMLElement {
  const label = formatSpwLabel(CONTROL_DESCRIPTORS.pinch.sigil, CONTROL_DESCRIPTORS.pinch.key);
  const row = make("div", { className: "look-words", data: { pinchGroup: "1" }, label: "Pinch behavior" }, make("span", {}, label),
    make("div", {},
      make("button", {
        data: { pinchMode: "scale" },
        title: "Pinch always scales nodes cleanly without entering them (hold Alt for an octave jump)",
        onclick: () => { setPinchMode("scale"); show(); },
      }, "scale"),
      make("button", {
        data: { pinchMode: "jump" },
        title: "Pinch past 2× enters a frame or past 0.5× steps up on release",
        onclick: () => { setPinchMode("jump"); show(); },
      }, "jump"),
    ));
  row.setAttribute("role", "group");
  rove(row);
  return row;
}

function primaryAppearanceRows(): HTMLElement[] {
  return [
    ...PRIMARY_ROWS.map(words),
    readingRow(
      "palette",
      formatSpwLabel(CONTROL_DESCRIPTORS.palette.sigil, CONTROL_DESCRIPTORS.palette.key),
      PALETTE_CHOICES,
      {
        operator: "Color words, bonds, and marks by canonical Spw operator",
        role: "Uniform slot-role colors",
        resonance: "Deterministic accent hues derived from each expression's slotHash",
      },
      setPaletteMode,
      true,
    ),
    readingRow(
      "contrast",
      formatSpwLabel(CONTROL_DESCRIPTORS.contrast.sigil, CONTROL_DESCRIPTORS.contrast.key),
      CONTRAST_CHOICES,
      {
        auto: "Follow system prefers-contrast",
        normal: "Standard optical stroke weight",
        high: "Stronger rings, links, and container borders",
      },
      setContrastMode,
    ),
    pinchRow(),
  ];
}

function fineControls(): HTMLDetailsElement {
  const details = document.createElement("details");
  details.className = "look-detour look-fine";
  const summary = document.createElement("summary");
  summary.textContent = "{} Brace & layout";
  details.append(
    summary,
    readingRow(
      "scale",
      formatSpwLabel(CONTROL_DESCRIPTORS.scale.sigil, CONTROL_DESCRIPTORS.scale.key),
      SCALE_CHOICES,
      {
        close: "Tighter radii and container walls",
        room: "Balanced default measure",
        wide: "Larger radii with proportional container breathing room",
      },
      setLayoutScale,
      true,
    ),
    readingRow(
      "braces",
      formatSpwLabel(CONTROL_DESCRIPTORS.braces.sigil, CONTROL_DESCRIPTORS.braces.key),
      ["boxes", "particles"] as const,
      {
        boxes: "Draw brace pairs as structural containers",
        particles: "Draw brace pairs as charged opener/closer dipole particles",
      },
      value => { setParticles(value === "particles"); },
      true,
    ),
    readingRow(
      "depth",
      formatSpwLabel(CONTROL_DESCRIPTORS.depth.sigil, CONTROL_DESCRIPTORS.depth.key),
      DEPTH_CHOICES,
      {
        all: "Unfold every nested body",
        two: "Unfold two levels; fold deeper bodies into literal cards",
        one: "Unfold one level; fold inner bodies into literal cards",
      },
      setDepthWord,
      true,
    ),
    readingRow(
      "labels",
      formatSpwLabel(CONTROL_DESCRIPTORS.labels.sigil, CONTROL_DESCRIPTORS.labels.key),
      LABELS_CHOICES,
      {
        shown: "Show container rim labels and tabs",
        hidden: "Hide container labels for quieter optical stills",
      },
      value => { setContainerLabels(value === "shown"); },
    ),
    ...FINE_ROWS.map(words),
  );
  return details;
}

function detour(): HTMLDetailsElement {
  const details = document.createElement("details");
  details.className = "look-detour";
  const summary = document.createElement("summary");
  summary.textContent = "Tables & textiles";
  const studio = make("button", {
    className: "look-studio",
    title: "Try glass nodes and brass edges on a framed charcoal table",
    onclick: () => wear({ table: "focus", frame: "mat", slips: "glass", edges: "brass", layout: "auto" }),
  }, "Glass studio");
  details.append(summary, pictures(), ...DETOUR_ROWS.map(words), studio);
  return details;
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
  document.querySelector("#look-open")?.setAttribute("aria-label", `stage and look: ${now.table}, ${now.frame}, ${now.slips} nodes, ${now.edges} edges`);
  const open = tray();
  if (!open?.childElementCount) return;
  const activePreset = now.table === "bench" && now.patchwork === "none" && now.lines === "smooth"
    ? (now.slips === "disc" && now.frame === "mat" && now.layout === "auto" ? "bench"
      : now.slips === "veil" && now.frame === "mat" ? "veil"
      : now.layout === "typeset" ? "typeset" : "")
    : "";
  for (const button of open.querySelectorAll<HTMLButtonElement>(".look-presets button")) {
    const isOn = button.dataset.preset === activePreset;
    button.setAttribute("aria-pressed", String(isOn));
    button.tabIndex = isOn || (!activePreset && button.dataset.preset === "bench") ? 0 : -1;
  }
  for (const group of open.querySelectorAll<HTMLElement>("[role=group][data-choice]")) {
    const word = now[(group.dataset.choice ?? "table") as LookChoice];
    for (const button of buttonsIn(group)) {
      const isOn = button.dataset.word === word && (button.dataset.frame ?? now.frame) === now.frame;
      button.setAttribute("aria-pressed", String(isOn));
      button.tabIndex = isOn ? 0 : -1;
    }
  }
  const readingValues: Record<string, string> = {
    palette: paletteMode(),
    contrast: contrastMode(),
    scale: layoutScale(),
    braces: particlesOn() ? "particles" : "boxes",
    depth: depthWord(),
    labels: containerLabelsShown() ? "shown" : "hidden",
  };
  for (const group of open.querySelectorAll<HTMLElement>("[role=group][data-reading-group]")) {
    const current = readingValues[group.dataset.readingGroup ?? ""] ?? "";
    for (const button of buttonsIn(group)) {
      const isOn = button.dataset.word === current;
      button.setAttribute("aria-pressed", String(isOn));
      button.tabIndex = isOn ? 0 : -1;
    }
  }
  for (const group of open.querySelectorAll<HTMLElement>(".look-pictures[role=group]")) {
    for (const button of buttonsIn(group)) {
      const isOn = button.dataset.word === now.table && button.dataset.frame === now.frame;
      button.setAttribute("aria-pressed", String(isOn));
      button.tabIndex = isOn ? 0 : -1;
    }
  }
  const pinchNow: PinchMode = getPinchMode();
  for (const button of open.querySelectorAll<HTMLButtonElement>("[data-pinch-group] button")) {
    const isOn = button.dataset.pinchMode === pinchNow;
    button.setAttribute("aria-pressed", String(isOn));
    button.tabIndex = isOn ? 0 : -1;
  }
  const summary = open.querySelector<HTMLElement>(".look-detour:not(.look-fine) > summary");
  if (summary) {
    const usingDetour = now.table !== "bench" || now.patchwork !== "none" || now.lines !== "smooth";
    summary.textContent = usingDetour ? `Tables & textiles · ${now.table}` : "Tables & textiles";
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
  open.append(presets(), ...primaryAppearanceRows(), fineControls(), detour(), foot());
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
    if (isOpen) open.querySelector<HTMLElement>(".look-presets button[tabindex='0'], .look-words button[aria-pressed=true]")?.focus({ preventScroll: true });
    else tryLook(null);
  });
  // A choice made elsewhere: the feel card, a settings line, the empty table.
  new MutationObserver(show).observe(document.body, {
    attributes: true,
    attributeFilter: [
      "data-table", "data-frame", "data-type", "data-layout", "data-slips",
      "data-marks", "data-patchwork", "data-lines", "data-edges",
      "data-palette", "data-contrast", "data-scale", "data-particles", "data-container-labels",
    ],
  });
  show();
}
