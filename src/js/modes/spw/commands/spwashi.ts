import type {SpwSideEffects} from "../types";

// spwashi grounds the canvas instead of leaving it: it holds one line, the
// ground mark on spwashi with its sites held in common in its body, and the
// word settles as ground does once it is drawn (operator-play.scss). Each
// site is a link: a second tap on it opens it (site-nodes.ts). honk, bonk and
// boof .land have expired (the creator, 2026-11-07).
export const SPWASHI_LINE = '.spwashi{spwashi.com, spw.quest, factshift.center}';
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
