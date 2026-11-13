import {initializeStorySequence}                                           from "../story/mode-story";
import {getDataIndexForNumber, getDocumentDataIndex, setDocumentDataIndex} from "./util";
import {
  acknowledgeSpwashiLonging,
  assignSpwashiCallbacks,
} from "../../spwashi/callbacks";

import { getAllNodes } from "../../simulation/nodes/data/selectors/multiple";
import { getSelectedNodes, setSelection } from "../../simulation/selection";
import { reinitSpwashi } from "../../spwashi/simulation-state";
import { recordActivation } from "../../ui/activation-trail";

// The color tool as layers (the creator, 2026-11-07: reflect on its utility,
// and on the visual meaning a color can carry). A color is a perspective: new
// nodes take the chosen one. Each swatch says how many nodes on the canvas
// carry it; a tap chooses it, and the panel stays open to say what that means;
// the chosen color can be selected whole, soloed (the rest dim, a lens, not a
// change), or painted onto the selection.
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
    button.setAttribute("aria-pressed", String(color === current));
    button.setAttribute("aria-label", `Color ${color}: ${count} on the canvas`);
  });
  const said = document.querySelector<HTMLElement>("[data-role=color-said]");
  const held = nodes.filter(node => colorOf(node) === current).length;
  if (said) said.textContent = `new nodes: color ${current} · ${held} on the canvas${solo !== null ? " · solo" : ""}`;
  const soloButton = document.querySelector<HTMLButtonElement>("[data-color-act=solo]");
  soloButton?.setAttribute("aria-pressed", String(solo !== null));
  const paint = document.querySelector<HTMLButtonElement>("[data-color-act=paint]");
  if (paint) paint.disabled = getSelectedNodes().length === 0;
}

function colorActs(container: HTMLElement): void {
  if (container.querySelector(".color-acts")) return;
  const row = container.appendChild(document.createElement("div"));
  row.className = "color-acts";
  row.innerHTML = `<output data-role="color-said" aria-live="polite"></output>
    <button type="button" data-color-act="select" title="Select every node of this color">select</button>
    <button type="button" data-color-act="solo" aria-pressed="false" title="Dim every other color (a lens; nothing changes)">solo</button>
    <button type="button" data-color-act="paint" title="Give the selection this color">paint</button>`;
  row.addEventListener("click", (event) => {
    const act = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>("[data-color-act]")?.dataset.colorAct;
    const current = getDocumentDataIndex();
    if (act === "select") {
      setSelection(getAllNodes().filter(node => colorOf(node) === current));
      // The selection shows at once, not at the next redraw.
      reinitSpwashi();
      requestAnimationFrame(applySolo);
    }
    else if (act === "solo") {
      solo = solo === null ? current : null;
      applySolo();
    } else if (act === "paint") {
      for (const node of getSelectedNodes()) {
        node.colorindex = current;
        node.color = undefined;
      }
      reinitSpwashi();
      requestAnimationFrame(applySolo);
    }
    renderColors();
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
  initializeStorySequence(true);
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
