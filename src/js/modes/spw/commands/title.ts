import type {SpwSideEffects} from "../types";

export function runTitleCommand(sideEffects: SpwSideEffects): void {
  // The whole line the title names (h1.ts keeps it as the payload); the tab's title is its head.
  const heading = document.querySelector<HTMLElement>('h1');
  const pageHeader = heading?.dataset.payload || document.title;
  sideEffects.nextDocumentMode = 'spw';
  sideEffects.valueStrings.push(`${pageHeader}`);
}
