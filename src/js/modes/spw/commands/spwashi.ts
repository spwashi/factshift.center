import type {SpwSideEffects} from "../types";

// spwashi grounds the canvas instead of leaving it: it holds one line, the
// ground mark on spwashi, its lands held in common in its body, here on
// factshift, and the word settles as ground does once it is drawn
// (operator-play.scss). The lands' own page is still at /_spwashi@.
export const SPWASHI_LINE = '.spwashi[lands]{lore, boon, bane, bone, bonk, honk, boof}(factshift)';
const SETTLE_MS = 900;

export function runSpwashiCommand(sideEffects: SpwSideEffects): void {
  sideEffects.valueStrings.push(SPWASHI_LINE);
  sideEffects.liveStrings.push(SPWASHI_LINE);
  sideEffects.nextDocumentMode = '';
  // Once the line is drawn, its word settles to ground.
  setTimeout(() => {
    const word = document.querySelector<SVGGElement>('g.node-group[data-node-id="anatomy:word"]');
    if (!word) return;
    word.dataset.operatorPlay = 'ground';
    setTimeout(() => delete word.dataset.operatorPlay, SETTLE_MS);
  }, 120);
}
