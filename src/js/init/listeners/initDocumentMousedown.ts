import {initFocalSquare} from "../../ui/focal-point";
import {initStageTouchYield} from "../../ui/flow-yield";

function isElementTarget(target: EventTarget | null): target is Element {
  return target instanceof Element;
}

export function initDocumentMousedown(): void {
  initStageTouchYield();
  document.body.addEventListener('mousedown', (event: MouseEvent) => {
    if (!isElementTarget(event.target)) return;
    if (event.target.tagName === 'BUTTON') return;
    if (event.target.tagName === 'CIRCLE') return;
    if (document.body.dataset.interfaceDepth !== 'standard') return;
    initFocalSquare();
  }, true);
}
