import {setDocumentMode}                                                   from "../index";
import {initializeStorySequence}                                           from "../story/mode-story";
import {getDataIndexForNumber, getDocumentDataIndex, setDocumentDataIndex} from "./util";
import {
  acknowledgeSpwashiLonging,
  assignSpwashiCallbacks,
} from "../../spwashi/callbacks";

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
    setDocumentMode(null);
  }
}

export function onColorModeStart(): void {
  initializeStorySequence(true);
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
