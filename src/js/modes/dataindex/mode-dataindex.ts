import {getDataIndexForNumber, getDocumentDataIndex, setDocumentDataIndex} from "./util";
import {
  acknowledgeSpwashiLonging,
  assignSpwashiCallbacks,
} from "../../spwashi/callbacks";

import { setDocumentMode } from "../../modes";
import { getAllNodes } from "../../simulation/nodes/data/selectors/multiple";
import { getSelectedNodes, setSelection } from "../../simulation/selection";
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
function renderColors(): void {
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
  if (said) said.textContent = `@${current} · ${held} here · new nodes${solo !== null ? " · solo" : ""} · same color pulls`;
  const soloButton = document.querySelector<HTMLButtonElement>("[data-color-act=solo]");
  soloButton?.setAttribute("aria-pressed", String(solo !== null));
  const select = document.querySelector<HTMLButtonElement>("[data-color-act=select]");
  if (select) select.disabled = held === 0;
  const paint = document.querySelector<HTMLButtonElement>("[data-color-act=paint]");
  if (paint) paint.disabled = getSelectedNodes().length === 0;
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
    <button type="button" data-color-act="paint" title="Write this color onto the selection. One color pulls; two colors push.">paint</button>`;
  row.addEventListener("click", (event) => {
    const act = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>("[data-color-act]")?.dataset.colorAct;
    const current = getDocumentDataIndex();
    let said = "";
    if (act === "select") {
      const nodes = getAllNodes().filter(node => colorOf(node) === current);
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
      for (const node of painted) {
        node.colorindex = current;
        node.color = undefined;
      }
      reinitSpwashi();
      requestAnimationFrame(applySolo);
      said = `painted @${current} · ${painted.length}`;
    }
    renderColors();
    // On a finger the panel covers the stage, so a look or a write hands
    // the canvas back. The sentence stays beside the handle. A pointer
    // keeps the panel: the stage is still in view, and the next color is one tap.
    if (said && window.matchMedia("(pointer: coarse)").matches) {
      setDocumentMode(null, false);
      sayNearHandle(said);
    }
  });
}

type ButtonGroupMap = Map<number, HTMLButtonElement[]>;

function getColorButtons(): HTMLButtonElement[] {
  return Array.from(
    document.querySelectorAll<HTMLButtonElement>('#colors button'),
  );
}

function getActiveColorButton(): HTMLButtonElement | null {
  return document.activeElement instanceof HTMLButtonElement
    ? document.activeElement
    : null;
}

function buildButtonGroups(
  buttons: HTMLButtonElement[],
  axis: 'x' | 'y',
): ButtonGroupMap {
  const groupsByPosition = new Map<number, HTMLButtonElement[]>();

  buttons.forEach(button => {
    const rect = button.getBoundingClientRect();
    const position = Math.round(axis === 'x' ? rect.x : rect.y);
    const group = groupsByPosition.get(position) || [];
    group.push(button);
    groupsByPosition.set(position, group);
  });

  return new Map(
    Array.from(groupsByPosition.entries())
      .sort(([a], [b]) => a - b)
      .map(([_, group], index) => {
        group.forEach(button => {
          button.dataset[axis] = `${index}`;
        });
        return [index, group];
      }),
  );
}

function focusGroupedButton(
  groups: ButtonGroupMap,
  axis: 'x' | 'y',
  step: 1 | -1,
): void {
  const activeButton = getActiveColorButton();
  if (!activeButton) return;

  const groupIndex = Number.parseInt(activeButton.dataset[axis] || '', 10);
  if (Number.isNaN(groupIndex)) return;

  const group = groups.get(groupIndex);
  if (!group?.length) return;

  const activeIndex = group.indexOf(activeButton);
  if (activeIndex < 0) return;

  const nextIndex = (activeIndex + step + group.length) % group.length;
  group[nextIndex]?.focus();
}

export function initializeDataindexMode(): void {
  const colorContainer = document.querySelector<HTMLElement>('#colors');
  if (!colorContainer) {
    acknowledgeSpwashiLonging('wondering about color container');
    return;
  }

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
  document
    .querySelector<HTMLButtonElement>(
      `#colors button[data-dataindex=${getDataIndexForNumber(getDocumentDataIndex())}]`,
    )
    ?.focus();

  const buttons = getColorButtons();
  const buttonsByX = buildButtonGroups(buttons, 'x');
  const buttonsByY = buildButtonGroups(buttons, 'y');

  assignSpwashiCallbacks({
    arrowUp: () => {
      focusGroupedButton(buttonsByX, 'x', -1);
    },
    arrowDown: () => {
      focusGroupedButton(buttonsByX, 'x', 1);
    },
    arrowRight: () => {
      focusGroupedButton(buttonsByY, 'y', 1);
    },
    arrowLeft: () => {
      focusGroupedButton(buttonsByY, 'y', -1);
    }
  });
}
