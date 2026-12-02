import {getDataIndexForNumber, getDocumentDataIndex, setDocumentDataIndex} from "./util";
import { acknowledgeSpwashiLonging } from "../../spwashi/callbacks";

import { setDocumentMode } from "../../modes";
import { getAllNodes } from "../../simulation/nodes/data/selectors/multiple";
import { getSelectedNodes, onSelectionChange, setSelection } from "../../simulation/selection";
import { reinitSpwashi } from "../../spwashi/simulation-state";
import { recordActivation } from "../../ui/activation-trail";
import { sayNearHandle } from "../../ui/handle-said";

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
  document.querySelectorAll<SVGGElement & { __data__?: { colorindex?: unknown } }>("g.node-group").forEach(group => {
    group.classList.toggle("color-dimmed", solo !== null && colorOf(group.__data__ ?? {}) !== solo);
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
  if (said) {
    said.textContent = actionResult || `@${current} · ${held} here · new nodes${solo !== null ? " · solo" : ""} · same color pulls`;
  }
  const soloButton = document.querySelector<HTMLButtonElement>("[data-color-act=solo]");
  soloButton?.setAttribute("aria-pressed", String(solo !== null));
  const select = document.querySelector<HTMLButtonElement>("[data-color-act=select]");
  if (select) select.disabled = held === 0;
}

function colorActs(container: HTMLElement): void {
  if (container.querySelector(".color-acts")) return;
  const row = container.appendChild(document.createElement("div"));
  row.className = "color-acts";
  row.innerHTML = `<output data-role="color-said" aria-live="polite"></output>
    <span class="color-look" role="group" aria-label="Look, without recoloring">
      <button type="button" data-color-act="select" title="Select every node of this color. Nothing is recolored.">select</button>
      <button type="button" data-color-act="solo" aria-pressed="false" title="Dim every other color. A lens: nothing is rewritten.">solo</button>
    </span>
    <button type="button" data-color-act="paint" disabled title="Write this color onto the selection. One color pulls; two colors push.">paint</button>`;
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
    if (act === "select") {
      const nodes = getAllNodes().filter(node => colorOf(node) === current);
      if (!nodes.length) return;
      setSelection(nodes);
      // The selection shows at once, not at the next redraw.
      reinitSpwashi();
      requestAnimationFrame(applySolo);
      said = `@${current} · ${nodes.length} selected`;
    }
    else if (act === "solo") {
      solo = solo === null ? current : null;
      applySolo();
      said = solo !== null ? `@${current} · solo · the rest dim` : "solo off";
    } else if (act === "paint") {
      const painted = getSelectedNodes();
      if (!painted.length) return;
      for (const node of painted) {
        node.colorindex = current;
        node.color = undefined;
      }
      reinitSpwashi();
      requestAnimationFrame(applySolo);
      said = `painted @${current} · ${painted.length}`;
    } else {
      return;
    }
    // On a finger the panel covers the stage, so a look or a write hands
    // the canvas back. The sentence stays beside the handle. A pointer
    // keeps the panel: the stage is still in view, and the next color is one tap.
    const handsBackCanvas = window.matchMedia("(pointer: coarse)").matches;
    renderColors(handsBackCanvas ? "" : said);
    if (handsBackCanvas) {
      setDocumentMode(null, false);
      sayNearHandle(said);
    }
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
