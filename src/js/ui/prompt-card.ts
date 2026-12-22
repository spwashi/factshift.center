// Prompt & metaphysical anatomy card inside the node panel.
// Turns the live canvas (held expression, visible nodes, recessed/folded
// vessels, active scene light, and container-label state) into a copy-ready
// Midjourney visual seed, GPT component concept-art brief, or portable .spw
// prompt block.
import {
  buildPromptPacket,
  getAnatomyComponent,
  INTERFACE_ANATOMY,
  type AnatomyId,
  type PromptTarget,
} from "../../ts/spw/prompt-packet";
import { getHeldLine, onHeldLine } from "../modes/spw/held-line";
import { getAllNodes } from "../simulation/nodes/data/selectors/multiple";
import { getSelectedNodes, onSelectionChange } from "../simulation/selection";
import { stageScale } from "../simulation/pinch";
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
    labelsHidden: !containerLabelsShown(),
    scale: stageScale(),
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

export function initPromptCard(): void {
  if (initialized) return;
  const card = document.querySelector<HTMLDetailsElement>('[data-group="prompt"]');
  const body = card?.querySelector<HTMLElement>(".card-body");
  if (!card || !body) return;
  initialized = true;

  let target: PromptTarget = "midjourney";
  let focus: AnatomyId = "cockpit";
  let userEdited = false;

  const stateBadge = card.querySelector<HTMLElement>('[data-role="prompt-state"]');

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

  const anatomyLabel = document.createElement("label");
  anatomyLabel.className = "prompt-anatomy-field";
  const anatomySpan = document.createElement("span");
  anatomySpan.textContent = "#>anatomy";
  const anatomySelect = document.createElement("select");
  anatomySelect.setAttribute("aria-label", "Choose interface component archetype");

  const wholeOpt = document.createElement("option");
  wholeOpt.value = "cockpit";
  wholeOpt.textContent = "#>[cockpit] Whole cockpit (9)";
  anatomySelect.append(wholeOpt);

  for (const comp of INTERFACE_ANATOMY) {
    const opt = document.createElement("option");
    opt.value = comp.id;
    opt.textContent = `${comp.spwSigil} ${comp.metaphysicalName}`;
    anatomySelect.append(opt);
  }
  anatomyLabel.append(anatomySpan, anatomySelect);

  const anatomyNote = document.createElement("p");
  anatomyNote.className = "prompt-anatomy-note";

  const stillToggle = document.createElement("button");
  stillToggle.type = "button";
  stillToggle.className = "prompt-still-toggle";
  stillToggle.title = "Hide box text tabs while keeping recessed wells and node color for clean image-model stills";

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

  const rebuildBtn = document.createElement("button");
  rebuildBtn.type = "button";
  rebuildBtn.textContent = "~refresh";
  rebuildBtn.title = "Rebuild the prompt from the current canvas state";

  const toSpwBtn = document.createElement("button");
  toSpwBtn.type = "button";
  toSpwBtn.textContent = "@spw";
  toSpwBtn.title = "Open a portable Spw brief in the Syntax Loom";

  const feedback = document.createElement("output");
  feedback.className = "prompt-feedback";
  feedback.setAttribute("aria-live", "polite");

  actionRow.append(copyBtn, rebuildBtn, toSpwBtn);
  body.replaceChildren(modeRow, anatomyLabel, anatomyNote, stillToggle, preview, actionRow, feedback);

  const syncStillButton = () => {
    const hidden = !containerLabelsShown();
    stillToggle.setAttribute("aria-pressed", String(hidden));
    stillToggle.textContent = hidden
      ? "=labels[hidden] · still"
      : "=labels[shown] · hide for still";
  };

  const targetSigil: Record<PromptTarget, string> = {
    midjourney: ">midjourney",
    "gpt-concept": "*concept_art",
    "spw-prompt": ".spw",
  };

  const refresh = (force = false) => {
    syncStillButton();
    const snapshot = readCanvasSnapshot();
    const packet = buildPromptPacket(snapshot, { target, focus });
    if (stateBadge) stateBadge.textContent = targetSigil[target];

    const comp = getAnatomyComponent(focus);
    anatomyNote.textContent = comp
      ? `${comp.metaphysicalRole}. Material: ${comp.materialCue}.`
      : packet.summary;

    if (force || !userEdited) {
      preview.value = packet.prompt;
    }
  };

  anatomySelect.addEventListener("change", () => {
    focus = anatomySelect.value as AnatomyId;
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
    const msg = ok ? `!copied ${targetSigil[target]}` : "select the prompt text to copy";
    feedback.textContent = msg;
    sayInNodePanel(msg);
  });

  rebuildBtn.addEventListener("click", () => {
    userEdited = false;
    refresh(true);
    feedback.textContent = `~refreshed ${targetSigil[target]}`;
  });

  toSpwBtn.addEventListener("click", () => {
    const packet = buildPromptPacket(readCanvasSnapshot(), { target: "spw-prompt", focus });
    openInSpw(packet.prompt);
  });

  onHeldLine(() => { if (card.open) refresh(); });
  onSelectionChange(() => { if (card.open) refresh(); });
  onCanvasSettingsChanged(() => { if (card.open) refresh(); });
  followNodePanel(() => { if (card.open && !userEdited) refresh(); });
  card.addEventListener("toggle", () => { if (card.open) refresh(); });
  refresh(true);
}
