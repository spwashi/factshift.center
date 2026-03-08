import type {SpwSideEffects} from "../types";

export function runTitleCommand(sideEffects: SpwSideEffects): void {
  const pageHeader = document.title;
  sideEffects.nextDocumentMode = 'spw';
  sideEffects.valueStrings.push(`${pageHeader}`);
}
