import { setDocumentMode } from "../modes";
import { getSpwashiEditor } from "../spwashi/editor-state";
import { framedBy, upHref } from "../modes/spw/frame-address";
import { frameParentName } from "../modes/spw/frame-page";
import { attachGestures, gestureKinds, type GestureMap } from "./gestures";
import { registerGestureKinds } from "./gesture-found";
import { canStepLines, stepLines } from "./hash-gestures";
import { canStepThread, openSpwTreePath, stepThread, threadPlace } from "../modes/spw/spw-talk";
import { summarize } from "../modes/spw/line-summary";
import { inspectLocalReading, sayRemaining } from "../modes/spw/local-reading";
import { fitInPlace } from "../util/fit-text";
import {
  classifySpwInput,
  getCurrentSpwDir,
  getCurrentSpwPath,
  hasSpwTreeDocs,
  listSpwChildren,
  loadSampleSpwDoc,
  onSpwTree,
  parentDirOf,
  setCurrentSpwPath,
} from "../modes/spw/spw-tree";
import { isStageMoved, onStageView, resetStageView, stageScale } from "../simulation/pinch";
import { formatScaleCue } from "./scale-cue";
import { sayNearHandle } from "./handle-said";

const inThread = (): boolean => threadPlace().of >= 2;

let lastLines: string[] = [];
let drawerOpen = false;
const panelKey = "factshift.held-panel-open";
let panelOpen = false;
try { panelOpen = sessionStorage.getItem(panelKey) === "true"; } catch { /* Session memory may be unavailable. */ }
let wired = false;

function ensureWired(): void {
  if (wired) return;
  wired = true;
  onSpwTree(() => {
    if (drawerOpen || lastLines.length || framedBy()) showHeldExpressions(lastLines);
  });
  onStageView(() => updateScaleChip());
}

function updateScaleChip(): void {
  const chip = document.querySelector<HTMLButtonElement>("#held-expressions .held-scale-chip");
  if (!chip) return;
  const k = stageScale();
  const moved = isStageMoved();
  const cue = formatScaleCue({
    plane: 'stage',
    label: moved ? undefined : 'home',
    scale: k,
  });
  chip.textContent = moved ? cue.text : `.stage · ×1.00`;
  chip.title = moved ? "Reset camera scale to ×1.00" : "Toggle Spw planes drawer";
  chip.toggleAttribute("data-moved", moved);
}

/** ← → on the corner instrument step through held lines, as they do on the frame. */
function initExpressionSwipe(box: HTMLElement): void {
  if (box.dataset.gestures) return;
  box.dataset.gestures = "";
  const map: GestureMap = {
    surface: "expressions",
    accept: event => !(event.target as Element).closest("#tree-trail"),
    swipe: {
      right: { name: () => (inThread() ? "line above" : canStepLines(-1) ? "earlier line" : ""), act: () => (inThread() ? void stepThread(-1) : stepLines(-1)) },
      left: { name: () => (inThread() ? "line below" : canStepLines(1) ? "later line" : ""), act: () => (inThread() ? void stepThread(1) : stepLines(1)) },
    },
  };
  attachGestures(box, map);
  registerGestureKinds(gestureKinds(map));
}

/** Open Spw mode with a line in the prompt, to run or rework. */
export function openInSpw(line: string): void {
  setDocumentMode("spw", false, true);
  setTimeout(() => {
    const editor = getSpwashiEditor();
    if (editor) {
      editor.value = line;
      editor.dispatchEvent(new Event("input"));
    }
    document.querySelector<HTMLElement>("#spw-print")?.focus({ preventScroll: true });
  }, 50);
}

/** Open the Inspect card on the selected node or the held line. */
function openInspection(): void {
  openNodeCard("#node-card-inspect");
}

/** Open the Prompt & metaphysical anatomy card for the current canvas. */
export function openPromptCard(): void {
  openNodeCard("#node-card-prompt");
}

function openNodeCard(selector: string): void {
  setDocumentMode("node", false, true);
  // The node panel needs the same corner on a narrow canvas.
  panelOpen = false;
  showHeldExpressions(lastLines);
  const card = document.querySelector<HTMLDetailsElement>(selector);
  if (!card) return;
  card.open = true;
  card.querySelector("summary")?.focus({ preventScroll: true });
  card.scrollIntoView({ block: "nearest" });
}

function makeButton(className: string, text: string, title: string, onClick: () => void): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = className;
  btn.textContent = text;
  btn.title = title;
  btn.addEventListener("click", onClick);
  return btn;
}

/** Draw the strip again as it stands: the thread it counts changed after it was drawn (spw-talk.ts). */
export function redrawHeldExpressions(): void {
  if (lastLines.length) showHeldExpressions(lastLines);
}

/**
 * Bottom-right Spw instrument: separates the three cognitive planes cleanly:
 *   1. Plane Bar: `^parent` / `^dir` · `@stage ×scale` · collapsible drawer toggle
 *   2. Active Specimen: fractal `summarize()` + inline `‹ at/of ›` thread stepper + explicit `@edit`
 *   3. Expandable Drawer: `#tree-trail` (frame/bodies), `.spw` directory/crawler tree, and `~"..."` links.
 */
export function showHeldExpressions(lines: string[]): void {
  lastLines = [...lines];
  ensureWired();

  const box = document.getElementById("held-expressions");
  if (!box) return;
  initExpressionSwipe(box);

  const up = upHref();
  const hasVisibleContext = lines.length > 0 || Boolean(up) || drawerOpen || isStageMoved();
  box.hidden = !hasVisibleContext;
  box.toggleAttribute("data-expanded", panelOpen && drawerOpen);
  box.toggleAttribute("data-compact", !panelOpen);
  if (box.hidden) return;

  // Preserve `#tree-trail` across re-renders so tree-trail.ts keeps its live node.
  const existingTrail = box.querySelector<HTMLElement>("#tree-trail") ?? (() => {
    const nav = document.createElement("nav");
    nav.id = "tree-trail";
    nav.setAttribute("aria-label", "Where you are in this line");
    nav.hidden = true;
    return nav;
  })();

  const primaryLine = lines[0] ?? "";
  const panelToggle = makeButton(
    "held-panel-toggle",
    panelOpen ? "▾" : primaryLine ? summarize(primaryLine, 18) : "[…]",
    panelOpen ? "Collapse expression panel" : "Expand expression panel",
    () => {
      panelOpen = !panelOpen;
      try { sessionStorage.setItem(panelKey, String(panelOpen)); } catch { /* Keep the in-memory choice. */ }
      showHeldExpressions(lastLines);
      box.querySelector<HTMLButtonElement>(".held-panel-toggle")?.focus({ preventScroll: true });
    },
  );
  panelToggle.setAttribute("aria-expanded", String(panelOpen));
  panelToggle.setAttribute("aria-label", panelOpen ? "Collapse expression panel" : `Expand expression panel${primaryLine ? `: ${primaryLine}` : ""}`);

  if (!panelOpen) {
    // Keep the live trail so its history and current body update while tucked away.
    // A held scenario says what it comes to, and opens where its numbers can be tried.
    const comparison = primaryLine ? inspectLocalReading(primaryLine)?.comparison : undefined;
    const result = comparison && sayRemaining(comparison);
    box.replaceChildren(existingTrail, ...(result
      ? [makeButton("held-scenario", `${result} · try it`, "Change what is available, or how much of it is usable", openInspection)]
      : []), panelToggle);
    return;
  }

  // 1. Plane Bar
  const planeBar = document.createElement("div");
  planeBar.className = "held-plane-bar";

  const hasDocs = hasSpwTreeDocs();
  if (up) {
    // The parent line's word: framedBy() is the address, which printed as [object Object].
    const parent = frameParentName() || "root";
    const back = document.createElement("a");
    back.href = up;
    back.dataset.up = "";
    back.textContent = `^ ${parent}`;
    back.title = `Back to ${parent}`;
    planeBar.append(back);
  } else {
    const curFile = getCurrentSpwPath();
    const fileLabel = hasDocs && curFile
      ? curFile.split("/").filter(Boolean).slice(-1)[0] || "docs"
      : "plane";
    planeBar.append(
      makeButton("held-dir-chip", `^ ${fileLabel}`, hasDocs ? `Browse local documents (${curFile})` : "Toggle frame & document drawer", () => {
        drawerOpen = !drawerOpen;
        showHeldExpressions(lastLines);
      }),
    );
  }

  const moved = isStageMoved();
  const scaleLabel = moved ? formatScaleCue({ plane: 'stage', scale: stageScale() }).text : `.stage · ×1.00`;
  const scaleChip = makeButton("held-scale-chip", scaleLabel, moved ? "Reset camera scale" : "Toggle Spw planes drawer", () => {
    if (isStageMoved()) {
      resetStageView();
      sayNearHandle(".stage · ×1.00");
    } else {
      drawerOpen = !drawerOpen;
      showHeldExpressions(lastLines);
    }
  });
  scaleChip.toggleAttribute("data-moved", moved);
  planeBar.append(scaleChip);

  const inspected = primaryLine ? classifySpwInput(primaryLine, getCurrentSpwPath() || "/.spw/pasted.spw") : null;
  const children = hasDocs ? listSpwChildren(getCurrentSpwDir()) : [];
  const toggleBadge = inspected && inspected.references.length > 0
    ? `~${inspected.references.length}`
    : hasDocs
      ? `${children.length}d`
      : `planes`;
  const drawerToggle = makeButton(
    "held-drawer-toggle",
    drawerOpen ? `▾ ${toggleBadge}` : `▸ ${toggleBadge}`,
    drawerOpen ? "Collapse frame & document planes" : "Expand frame & local documents",
    () => {
      drawerOpen = !drawerOpen;
      showHeldExpressions(lastLines);
    },
  );
  drawerToggle.setAttribute("aria-expanded", String(drawerOpen));
  planeBar.append(drawerToggle, panelToggle);

  // 2. Primary Specimen Row
  const specimenRow = document.createElement("div");
  specimenRow.className = "held-specimen-row";
  specimenRow.hidden = lines.length === 0;

  if (primaryLine) {
    const specText = summarize(primaryLine, 34);
    const lineBtn = makeButton("held-specimen-line", "", primaryLine, () => {
      if (isStageMoved()) {
        resetStageView();
        sayNearHandle(".stage · ×1.00");
      } else {
        drawerOpen = !drawerOpen;
        showHeldExpressions(lastLines);
      }
    });
    const code = document.createElement("code");
    code.textContent = specText;
    // Said again at the width the row gives it, once it is drawn (util/fit-text.ts).
    fitInPlace(code, chars => summarize(primaryLine, chars));
    lineBtn.append(code);
    specimenRow.append(lineBtn);

    const { at, of, kept, said } = threadPlace();
    if (of >= 2) {
      const nav = document.createElement("span");
      nav.className = "held-thread-nav";
      const above = canStepThread(-1);
      const below = canStepThread(1);
      const prevBtn = makeButton("held-step-btn", "↑", above.label || "the first line", () => void stepThread(-1));
      prevBtn.disabled = !above.can;
      const count = document.createElement("span");
      count.className = "held-thread-count";
      // A held line the thread does not keep is counted in words, not a dash.
      count.textContent = at < 0 ? `outside · ${of}` : `${at + 1} of ${of}`;
      const cut = said > kept ? `; the thread keeps ${kept} of the file's ${said}` : "";
      count.title = at < 0 ? `The held line is not one of these ${of} lines: ↓ holds the first, ↑ the last${cut}` : `line ${at + 1} of ${of}${cut}`;
      const nextBtn = makeButton("held-step-btn", "↓", below.label || "the last line", () => void stepThread(1));
      nextBtn.disabled = !below.can;
      nav.append(prevBtn, count, nextBtn);
      specimenRow.append(nav);
    }

    specimenRow.append(
      makeButton("held-edit-btn", "@edit", "Open expression in the Syntax Loom", () => openInSpw(primaryLine)),
      makeButton("held-edit-btn", ">prompt", "Project canvas into a Midjourney seed, concept-art brief, or .spw prompt", openPromptCard),
      makeButton("held-edit-btn", "?inspect", "Probe the selected node or held expression", openInspection),
    );
  }

  // 3. Collapsible Drawer (Frame Trail · .spw Tree · ~Refs · Extra Lines)
  const drawer = document.createElement("div");
  drawer.className = "held-drawer";
  drawer.hidden = !drawerOpen;

  if (drawerOpen) {
    // Local user-owned documents (zero-default; opt-in sample behind button)
    const treeSection = document.createElement("section");
    treeSection.className = "held-spw-tree";
    const curDir = getCurrentSpwDir();
    const curFile = getCurrentSpwPath();

    const treeHeader = document.createElement("div");
    treeHeader.className = "held-section-head";
    const dirLabel = document.createElement("span");
    dirLabel.textContent = hasDocs ? `^docs · ${curDir} · read only` : `^docs · empty`;
    treeHeader.append(dirLabel);
    if (hasDocs && curDir !== "/") {
      const upDir = parentDirOf(curDir);
      treeHeader.append(
        makeButton("held-mini-chip", "..", `Go up to ${upDir}`, () => {
          setCurrentSpwPath(upDir);
        }),
      );
    }
    treeSection.append(treeHeader);

    const treeList = document.createElement("div");
    treeList.className = "held-chip-list";
    if (!hasDocs) {
      treeList.append(
        makeButton(
          "held-tree-chip",
          "+ load sample",
          "Load a small spatial sketch into local memory (read only)",
          () => {
            const { node } = loadSampleSpwDoc();
            void openSpwTreePath(node.path);
          },
        ),
      );
    } else {
      for (const node of children.slice(0, 12)) {
        const isDir = node.kind === "dir";
        const isStub = node.kind === "file" && !node.source.trim();
        const label = isDir ? `${node.name}/` : isStub ? `~${node.name}` : node.name;
        const chip = makeButton(
          "held-tree-chip",
          label,
          isDir ? `Open directory ${node.path}` : isStub ? `Inspect or crawl ${node.path} (read only)` : `Read ${node.path} on canvas (does not run)`,
          () => {
            void openSpwTreePath(node.path);
          },
        );
        chip.toggleAttribute("data-current", node.path === curFile);
        chip.toggleAttribute("data-dir", isDir);
        chip.toggleAttribute("data-stub", isStub);
        treeList.append(chip);
      }
    }
    treeSection.append(treeList);
    drawer.append(treeSection);

    // Outgoing ~"..." references from active held expression
    if (inspected && inspected.references.length > 0) {
      const refsSection = document.createElement("section");
      refsSection.className = "held-refs-row";
      const refsHead = document.createElement("div");
      refsHead.className = "held-section-head";
      refsHead.textContent = `~refs (${inspected.references.length})`;
      refsSection.append(refsHead);

      const refsList = document.createElement("div");
      refsList.className = "held-chip-list";
      for (const ref of inspected.references.slice(0, 8)) {
        const display = ref.alias ? `@${ref.alias} → ${ref.rawPath}` : `~"${ref.rawPath}"`;
        refsList.append(
          makeButton("held-ref-chip", display, `Expand ${ref.resolvedPath} into local Spw memory`, () => {
            void openSpwTreePath(ref.resolvedPath);
          }),
        );
      }
      refsSection.append(refsList);
      drawer.append(refsSection);
    }

    // Extra held lines if multiple pinned
    const extraList = document.createElement("ol");
    extraList.className = "held-extra-lines";
    extraList.hidden = lines.length <= 1;
    for (const line of lines.slice(1)) {
      const item = document.createElement("li");
      const extra = makeButton("held-extra-btn", summarize(line, 30), `Edit: ${line}`, () => openInSpw(line));
      fitInPlace(extra, chars => summarize(line, chars));
      item.append(extra);
      extraList.append(item);
    }
    drawer.append(extraList);
  }

  // The trail (#>file › line › body{…}) is where you are, so it stays in sight
  // above the held line whenever tree-trail.ts finds it worth showing; the
  // drawer keeps the tree and the refs.
  box.replaceChildren(drawer, existingTrail, specimenRow, planeBar);
}
