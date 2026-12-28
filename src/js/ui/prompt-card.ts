// Prompt synthesis, operational pivot controls, and metaphysical anatomy card.
// Lets the author pivot a component's [mode] and <lens>, compose two component
// operads via ~>, &, ~, or brace crawl, stage the live Spw operad directly on
// the canvas, or copy a Midjourney seed / GPT concept-art brief / .spw block.
import {
  buildPromptPacket,
  getAnatomyComponent,
  INTERFACE_ANATOMY,
  type AnatomyId,
  type CompositionJoin,
  type PromptTarget,
} from "../../ts/spw/prompt-packet";
import { getHeldLine, onHeldLine, setHeldLine } from "../modes/spw/held-line";
import { getAllNodes } from "../simulation/nodes/data/selectors/multiple";
import { getSelectedNodes, onSelectionChange } from "../simulation/selection";
import { stageZoom } from "../simulation/camera";
import { containerLabelsShown, toggleContainerLabels } from "../modes/spw/reading";
import { readLiveCanvasSettings, onCanvasSettingsChanged } from "./canvas-settings";
import { followNodePanel, sayInNodePanel } from "./node-panel";
import { openInSpw } from "./held-expressions";

let initialized = false;

function readCanvasSnapshot() {
  const settings = readLiveCanvasSettings();
  const titleEl = document.querySelector<HTMLElement>("h1");
  const allNodes = getAllNodes();
  const selected = getSelectedNodes();
  const openVessels = document.querySelectorAll("g.region-group.region-body:not(.region-folded)").length;
  const foldedVessels = document.querySelectorAll("g.region-group.region-body.region-folded").length;

  return {
    line: getHeldLine(),
    title: titleEl?.textContent?.trim() ?? "",
    nodes: allNodes.map(node => String(node.name ?? "")).filter(Boolean),
    selectedNodes: selected.map(node => String(node.name ?? "")).filter(Boolean),
    openVessels,
    foldedVessels,
    scene: settings.scene,
    palette: settings.palette,
    table: settings.table,
    under: { patchwork: settings.patchwork, lines: settings.lines, slips: settings.slips, edges: settings.edges, frame: settings.frame },
    labelsHidden: !containerLabelsShown(),
    scale: stageZoom(),
  };
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to a hidden selection copy below.
  }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

const TARGET_SIGIL: Record<PromptTarget, string> = {
  midjourney: ">midjourney",
  "gpt-concept": "*concept_art",
  "spw-prompt": ".spw",
};

const JOINS: ReadonlyArray<{ id: CompositionJoin; label: string; title: string }> = [
  { id: "~>", label: "~>", title: "Morphism: directed flow from primary into partner" },
  { id: "&", label: "&", title: "Coupling: co-bound invariant uniting both instruments" },
  { id: "~", label: "~", title: "Duality: resonant architectural balance between instruments" },
  { id: "crawl", label: "{}.{ }", title: "Brace crawl: studio walk across both self-contained instruments" },
];

export function initPromptCard(): void {
  if (initialized) return;
  const card = document.querySelector<HTMLDetailsElement>('[data-group="prompt"]');
  const body = card?.querySelector<HTMLElement>(".card-body");
  if (!card || !body) return;
  initialized = true;

  let target: PromptTarget = "midjourney";
  let focus: AnatomyId = "cockpit";
  let mode = "";
  let lens = "";
  let partner: AnatomyId | "" = "";
  let join: CompositionJoin = "~>";
  let lastSpwExpression = "";
  let userEdited = false;

  const stateBadge = card.querySelector<HTMLElement>('[data-role="prompt-state"]');

  // 1. Target selector (>midjourney · *concept_art · .spw)
  const modeRow = document.createElement("div");
  modeRow.className = "action-group prompt-target-group";
  modeRow.setAttribute("role", "group");
  modeRow.setAttribute("aria-label", "Prompt target");

  const targets: ReadonlyArray<{ id: PromptTarget; label: string; title: string }> = [
    { id: "midjourney", label: ">midjourney", title: "Project the canvas outward as a Midjourney visual seed" },
    { id: "gpt-concept", label: "*concept_art", title: "Materialize a metaphysical component concept-art brief" },
    { id: "spw-prompt", label: ".spw", title: "Ground the active canvas state as a portable .spw prompt" },
  ];

  const targetButtons = new Map<PromptTarget, HTMLButtonElement>();
  for (const item of targets) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = item.label;
    btn.title = item.title;
    btn.setAttribute("aria-pressed", String(item.id === target));
    btn.addEventListener("click", () => {
      target = item.id;
      userEdited = false;
      for (const [id, button] of targetButtons) {
        button.setAttribute("aria-pressed", String(id === target));
      }
      refresh(true);
    });
    targetButtons.set(item.id, btn);
    modeRow.append(btn);
  }

  // 2. Primary component operad selector (#>anatomy)
  const anatomyLabel = document.createElement("label");
  anatomyLabel.className = "prompt-anatomy-field";
  const anatomySpan = document.createElement("span");
  anatomySpan.textContent = "#>anatomy";
  const anatomySelect = document.createElement("select");
  anatomySelect.setAttribute("aria-label", "Choose primary interface operad");

  const wholeOpt = document.createElement("option");
  wholeOpt.value = "cockpit";
  wholeOpt.textContent = "#>[cockpit] Full crawl (9)";
  anatomySelect.append(wholeOpt);

  for (const comp of INTERFACE_ANATOMY) {
    const opt = document.createElement("option");
    opt.value = comp.id;
    opt.textContent = `${comp.spwSigil} ${comp.metaphysicalName}`;
    anatomySelect.append(opt);
  }
  anatomyLabel.append(anatomySpan, anatomySelect);

  // 3. Operational pivot axes ([mode] & <lens>) + algebraic composition partner
  const pivotPanel = document.createElement("div");
  pivotPanel.className = "prompt-pivot-panel";
  pivotPanel.hidden = true;

  const modePivotRow = document.createElement("div");
  modePivotRow.className = "action-group prompt-pivot-row";
  modePivotRow.setAttribute("role", "group");
  modePivotRow.setAttribute("aria-label", "Pivot operational mode");

  const lensPivotRow = document.createElement("div");
  lensPivotRow.className = "action-group prompt-pivot-row";
  lensPivotRow.setAttribute("role", "group");
  lensPivotRow.setAttribute("aria-label", "Pivot interpretive lens");

  const composeRow = document.createElement("div");
  composeRow.className = "prompt-compose-row";

  const joinGroup = document.createElement("div");
  joinGroup.className = "action-group prompt-join-group";
  joinGroup.setAttribute("role", "group");
  joinGroup.setAttribute("aria-label", "Composition operator");

  const joinButtons = new Map<CompositionJoin, HTMLButtonElement>();
  for (const j of JOINS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = j.label;
    btn.title = j.title;
    btn.setAttribute("aria-pressed", String(j.id === join));
    btn.addEventListener("click", () => {
      join = j.id;
      userEdited = false;
      for (const [id, button] of joinButtons) {
        button.setAttribute("aria-pressed", String(id === join));
      }
      refresh(true);
    });
    joinButtons.set(j.id, btn);
    joinGroup.append(btn);
  }

  const partnerSelect = document.createElement("select");
  partnerSelect.className = "prompt-partner-select";
  partnerSelect.setAttribute("aria-label", "Compose with a second component");

  const nonePartner = document.createElement("option");
  nonePartner.value = "";
  nonePartner.textContent = "+ compose partner…";
  partnerSelect.append(nonePartner);
  for (const comp of INTERFACE_ANATOMY) {
    const opt = document.createElement("option");
    opt.value = comp.id;
    opt.textContent = `${comp.spwSigil} ${comp.metaphysicalName}`;
    partnerSelect.append(opt);
  }

  composeRow.append(joinGroup, partnerSelect);
  pivotPanel.append(modePivotRow, lensPivotRow, composeRow);

  // 4. Live parse-verified Spw expression strip
  const basisCode = document.createElement("code");
  basisCode.className = "prompt-basis-expr";
  basisCode.title = "Active operational Spw expression (click !stage to project onto the canvas)";

  const anatomyNote = document.createElement("p");
  anatomyNote.className = "prompt-anatomy-note";

  const stillToggle = document.createElement("button");
  stillToggle.type = "button";
  stillToggle.className = "prompt-still-toggle";
  stillToggle.title = "Hide box text tabs while keeping recessed wells and node color for clean image-model stills";

  const ratio = document.createElement("select");
  ratio.setAttribute("aria-label", "Midjourney aspect ratio");
  for (const size of ["16:9", "9:16", "4:5", "1:1", "3:2", "21:9"]) {
    ratio.add(new Option("Frame " + size, size));
  }
  ratio.onchange = () => {
    if (userEdited) feedback.textContent = "Refresh to apply this frame to a new prompt.";
    else refresh();
  };

  const preview = document.createElement("textarea");
  preview.className = "prompt-output-field";
  preview.rows = 6;
  preview.spellcheck = false;
  preview.setAttribute("aria-label", "Generated canvas prompt");
  preview.addEventListener("input", () => {
    userEdited = true;
  });

  const actionRow = document.createElement("div");
  actionRow.className = "action-group prompt-actions";

  const copyBtn = document.createElement("button");
  copyBtn.type = "button";
  copyBtn.textContent = "!copy";
  copyBtn.title = "Copy the prompt packet to your clipboard";

  const stageBtn = document.createElement("button");
  stageBtn.type = "button";
  stageBtn.textContent = "!stage";
  stageBtn.title = "Lay this pivoted/composed Spw operad directly onto the canvas";

  const rebuildBtn = document.createElement("button");
  rebuildBtn.type = "button";
  rebuildBtn.textContent = "~refresh";
  rebuildBtn.title = "Rebuild the prompt from the current canvas state";

  const toSpwBtn = document.createElement("button");
  toSpwBtn.type = "button";
  toSpwBtn.textContent = "@spw";
  toSpwBtn.title = "Open this operational expression in the Syntax Loom";

  const feedback = document.createElement("output");
  feedback.className = "prompt-feedback";
  feedback.setAttribute("aria-live", "polite");

  actionRow.append(copyBtn, stageBtn, rebuildBtn, toSpwBtn);
  body.replaceChildren(
    modeRow,
    anatomyLabel,
    pivotPanel,
    basisCode,
    anatomyNote,
    stillToggle,
    ratio,
    preview,
    actionRow,
    feedback,
  );

  const rebuildPivotButtons = () => {
    const comp = getAnatomyComponent(focus);
    pivotPanel.hidden = !comp;
    if (!comp) return;
    if (!comp.pivotModes.includes(mode)) mode = comp.defaultMode;
    if (!comp.pivotLenses.includes(lens)) lens = comp.defaultLens;
    if (partner === comp.id) {
      partner = "";
      partnerSelect.value = "";
    }

    modePivotRow.replaceChildren(
      ...comp.pivotModes.map(m => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = `[${m}]`;
        b.setAttribute("aria-pressed", String(m === mode));
        b.addEventListener("click", () => {
          mode = m;
          userEdited = false;
          rebuildPivotButtons();
          refresh(true);
        });
        return b;
      }),
    );

    lensPivotRow.replaceChildren(
      ...comp.pivotLenses.map(l => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = `<${l}>`;
        b.setAttribute("aria-pressed", String(l === lens));
        b.addEventListener("click", () => {
          lens = l;
          userEdited = false;
          rebuildPivotButtons();
          refresh(true);
        });
        return b;
      }),
    );

    for (const opt of partnerSelect.options) {
      opt.disabled = opt.value === comp.id;
    }
  };

  const syncStillButton = () => {
    const hidden = !containerLabelsShown();
    stillToggle.setAttribute("aria-pressed", String(hidden));
    stillToggle.textContent = hidden
      ? "=labels[hidden] · still"
      : "=labels[shown] · hide for still";
  };

  const refresh = (force = false) => {
    syncStillButton();
    const snapshot = readCanvasSnapshot();
    ratio.hidden = target !== "midjourney";
    const packet = buildPromptPacket(snapshot, {
      aspectRatio: ratio.value,
      target,
      focus,
      mode: mode || undefined,
      lens: lens || undefined,
      partner,
      join,
    });
    lastSpwExpression = packet.spwExpression;
    if (stateBadge) stateBadge.textContent = TARGET_SIGIL[target];
    basisCode.textContent = packet.spwExpression;
    anatomyNote.textContent = packet.summary;

    if (force || !userEdited) {
      preview.value = packet.prompt;
    }
  };

  anatomySelect.addEventListener("change", () => {
    focus = anatomySelect.value as AnatomyId;
    mode = "";
    lens = "";
    userEdited = false;
    rebuildPivotButtons();
    refresh(true);
  });

  partnerSelect.addEventListener("change", () => {
    partner = partnerSelect.value as AnatomyId | "";
    userEdited = false;
    refresh(true);
  });

  stillToggle.addEventListener("click", () => {
    toggleContainerLabels();
    userEdited = false;
    refresh(true);
    const hidden = !containerLabelsShown();
    const msg = hidden ? "=labels[hidden] · still ready" : "=labels[shown]";
    feedback.textContent = msg;
    sayInNodePanel(msg);
  });

  copyBtn.addEventListener("click", async () => {
    const ok = await copyText(preview.value);
    const msg = ok ? `!copied ${TARGET_SIGIL[target]}` : "select the prompt text to copy";
    feedback.textContent = msg;
    sayInNodePanel(msg);
  });

  stageBtn.addEventListener("click", () => {
    if (!lastSpwExpression) return;
    setHeldLine(lastSpwExpression);
    const msg = `!staged ${lastSpwExpression.slice(0, 42)}`;
    feedback.textContent = msg;
    sayInNodePanel(msg);
  });

  rebuildBtn.addEventListener("click", () => {
    userEdited = false;
    refresh(true);
    feedback.textContent = `~refreshed ${TARGET_SIGIL[target]}`;
  });

  toSpwBtn.addEventListener("click", () => {
    openInSpw(lastSpwExpression);
  });

  onHeldLine(() => { if (card.open) refresh(); });
  onSelectionChange(() => { if (card.open) refresh(); });
  onCanvasSettingsChanged(() => { if (card.open) refresh(); });
  followNodePanel(() => { if (card.open && !userEdited) refresh(); });
  card.addEventListener("toggle", () => { if (card.open) refresh(); });
  rebuildPivotButtons();
  refresh(true);
}
