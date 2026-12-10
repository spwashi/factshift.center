import {getDataIndexForNumber, getDocumentDataIndex, setDocumentDataIndex} from "./util";
import { acknowledgeSpwashiLonging } from "../../spwashi/callbacks";
import { getAllNodes } from "../../simulation/nodes/data/selectors/multiple";
import { getSelectedNodes, onSelectionChange, setSelection } from "../../simulation/selection";
import { selectionMark } from "../mapfilter/selection-words";
import { withVerb } from "../../ui/phrase.mjs";
import { reinitSpwashi } from "../../spwashi/simulation-state";
import { recordActivation } from "../../ui/activation-trail";
import { yieldToFlow } from "../../ui/flow-yield";
import { boundDatum } from "../../util/bound-datum";

// The color tool as perspectives (@). A color is a layer new nodes take.
// A swatch stands taller as more nodes wear it; the law does not: nodes of one
// color pull, and two colors push (relations.ts). Select and solo look.
// Paint writes. A tap chooses the layer, and the panel stays open to say so.
const colorOf = (node: { colorindex?: unknown }): number => {
  const value = node.colorindex;
  const parsed = typeof value === "number" ? value : Number.parseInt(String(value ?? "").split("-").reverse()[0] ?? "", 10);
  return Number.isNaN(parsed) ? 0 : parsed;
};
const swatchColor = (button: HTMLElement): number => Number.parseInt(String(button.dataset.dataindex ?? "").split("-").reverse()[0] ?? "", 10);
let solo: number | null = null;

function applySolo(): void {
  document.querySelectorAll<SVGGElement>("g.node-group").forEach(group => {
    group.classList.toggle("color-dimmed", solo !== null && colorOf(boundDatum<{ colorindex?: unknown }>(group) ?? {}) !== solo);
  });
}

/** Counts on the swatches, the chosen one marked, and the line that says what the choice means. */
function renderColors(actionResult = ""): void {
  const current = getDocumentDataIndex();
  const nodes = getAllNodes();
  getColorButtons().forEach(button => {
    const color = swatchColor(button);
    const count = nodes.filter(node => colorOf(node) === color).length;
    button.textContent = count ? String(count) : "";
    button.dataset.count = String(count);
    button.style.setProperty("--count", String(count));
    button.setAttribute("aria-pressed", String(color === current));
    button.setAttribute("aria-label", `@${color}: ${count} here. Same color pulls.`);
  });
  const said = document.querySelector<HTMLElement>("[data-role=color-said]");
  const held = nodes.filter(node => colorOf(node) === current).length;
  const mode = document.querySelector<HTMLElement>("[data-role=color-mode]");
  if (mode) mode.textContent = `@color[${current}]`;
  if (said) {
    said.textContent = actionResult || `${selectionMark(getSelectedNodes().length)} @${current}`;
  }
  const soloButton = document.querySelector<HTMLButtonElement>("[data-color-act=solo]");
  soloButton?.setAttribute("aria-pressed", String(solo !== null));
  document.querySelectorAll<HTMLButtonElement>("[data-color-act=select], [data-color-act=add]").forEach(button => {
    button.disabled = held === 0;
  });
}

function colorActs(container: HTMLElement): void {
  if (container.querySelector(".color-acts")) return;
  const row = container.appendChild(document.createElement("div"));
  row.className = "color-acts";
  row.innerHTML = `<output data-role="color-said" aria-live="polite"></output>
    <span class="color-look" role="group" aria-label="Look, without recoloring">
      <button type="button" data-color-act="select" title="Replace the selection with every node of this color. Nothing is recolored.">select</button>
      <button type="button" data-color-act="add" title="Add every node of this color to the selection. Nothing is recolored.">add</button>
      <button type="button" data-color-act="solo" aria-pressed="false" title="Dim the other layers. The selection stays. Nothing is rewritten.">solo</button>
    </span>
    <button type="button" data-color-act="paint" disabled title="Write this layer onto the selection. One color pulls; two colors push.">paint</button>`;
  const paint = row.querySelector<HTMLButtonElement>("[data-color-act=paint]")!;
  const syncPaint = (selected: ReturnType<typeof getSelectedNodes>) => {
    paint.disabled = selected.length === 0;
  };
  syncPaint(getSelectedNodes());
  onSelectionChange(syncPaint);
  row.addEventListener("click", (event) => {
    const act = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>("[data-color-act]")?.dataset.colorAct;
    const current = getDocumentDataIndex();
    let said = "";
    if (act === "select" || act === "add") {
      const ofColor = getAllNodes().filter(node => colorOf(node) === current);
      if (!ofColor.length) return;
      const next = act === "add"
        ? [...getSelectedNodes(), ...ofColor.filter(node => !getSelectedNodes().some(held => held.id === node.id))]
        : ofColor;
      setSelection(next);
      reinitSpwashi();
      requestAnimationFrame(applySolo);
      said = withVerb(selectionMark(next.length), `@${current}`);
    }
    else if (act === "solo") {
      solo = solo === null ? current : null;
      applySolo();
      said = solo !== null
        ? withVerb(`@color[${current}]`, "solo")
        : `@color[${current}]`;
    } else if (act === "paint") {
      const painted = getSelectedNodes();
      if (!painted.length) return;
      for (const node of painted) {
        node.colorindex = current;
        node.color = undefined;
      }
      reinitSpwashi();
      requestAnimationFrame(applySolo);
      said = withVerb(selectionMark(painted.length), `@${current}`);
    } else {
      return;
    }
    // Paint commits a visible transform on stage and yields immediately unless
    // Shift is held; select and solo stay iterative on wide fine-pointer viewports
    // while yielding on coarse/occluding screens.
    const decision = yieldToFlow({
      consequence: "stage-handoff",
      receipt: said,
      holdOpen: event.shiftKey,
      iterative: act !== "paint",
    });
    renderColors(decision.closeTool ? "" : said);
  });
}

function getColorButtons(): HTMLButtonElement[] {
  return Array.from(
    document.querySelectorAll<HTMLButtonElement>('#colors button'),
  );
}

function moveSwatchFocus(event: KeyboardEvent): void {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const { key } = event;
  if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"].includes(key)) return;
  const buttons = getColorButtons();
  const activeIndex = buttons.findIndex(button => button === event.target);
  if (activeIndex < 0) return;

  // A palette step must stay here even when the canvas can step to another concept.
  event.preventDefault();
  event.stopPropagation();
  if (key === "Home" || key === "End") {
    buttons[key === "Home" ? 0 : buttons.length - 1].focus({ preventScroll: true });
    return;
  }

  // Read the current rows. Swatch heights can change as the counts change.
  const swatches = buttons.map(button => {
    const rect = button.getBoundingClientRect();
    return { button, top: Math.round(rect.top), x: rect.left + rect.width / 2 };
  });
  const current = swatches[activeIndex];
  const step = key === "ArrowLeft" || key === "ArrowUp" ? -1 : 1;
  if (key === "ArrowLeft" || key === "ArrowRight") {
    const row = swatches.filter(swatch => swatch.top === current.top).sort((a, b) => a.x - b.x);
    const next = (row.indexOf(current) + step + row.length) % row.length;
    row[next].button.focus({ preventScroll: true });
    return;
  }

  const rows = [...new Set(swatches.map(swatch => swatch.top))].sort((a, b) => a - b);
  const nextRow = rows[(rows.indexOf(current.top) + step + rows.length) % rows.length];
  const nearest = swatches.filter(swatch => swatch.top === nextRow)
    .sort((a, b) => Math.abs(a.x - current.x) - Math.abs(b.x - current.x))[0];
  nearest.button.focus({ preventScroll: true });
}

export function initializeDataindexMode(): void {
  const colorContainer = document.querySelector<HTMLElement>('#colors');
  if (!colorContainer) {
    acknowledgeSpwashiLonging('wondering about color container');
    return;
  }

  colorContainer.onkeydown = moveSwatchFocus;
  colorContainer.onclick = function (event: MouseEvent) {
    const target = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>(
      'button[data-dataindex]',
    );
    const color = target?.dataset.dataindex;
    if (!color) return;

    setDocumentDataIndex(color);
    recordActivation({
      kind: 'swatch',
      id: `swatch-${getDocumentDataIndex()}`,
      family: 'dataindex',
      label: `color ${getDocumentDataIndex()}`,
      spw: `@color[${getDocumentDataIndex()}]`,
    });
    // The panel stays open to say what the choice means; the acts are beside it.
    if (solo !== null) {
      solo = getDocumentDataIndex();
      applySolo();
    }
    renderColors();
  }
  const panel = document.querySelector<HTMLElement>("#color-mode-container");
  if (panel) colorActs(panel);
}

export function onColorModeStart(): void {
  renderColors();
  const swatch = document.querySelector<HTMLButtonElement>(
    `#colors button[data-dataindex=${getDataIndexForNumber(getDocumentDataIndex())}]`,
  );
  if (!swatch) return;
  if (swatch.getClientRects().length > 0) {
    swatch.focus({ preventScroll: true });
    return;
  }

  // On a narrow screen the tool appears after the mode menu closes. The lens
  // and handle may also open a tool while keeping focus for their next step.
  queueMicrotask(() => {
    const focused = document.activeElement;
    if (document.body.dataset.mode === "color" &&
        (focused === document.body || focused?.closest("#mainmenu-shortcuts, #colors"))) {
      swatch.focus({ preventScroll: true });
    }
  });
}
