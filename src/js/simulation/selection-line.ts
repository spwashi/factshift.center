import { getSelectedNodes } from "./selection";
import { joinParts } from "../vendor/spw-reader/reader.min.js";

/** The selection as a line of Spw: one name alone, or the names in order in a body ({a.b.c}). */
export function selectionAsLine(): string {
  const names = getSelectedNodes()
    .map(node => String(node.name ?? node.identity ?? '').replace(/^[(<]|[)>]$/g, ''))
    .filter(Boolean);
  return names.length === 1 ? names[0] : names.length ? `{${joinParts(names, '.')}}` : '';
}
