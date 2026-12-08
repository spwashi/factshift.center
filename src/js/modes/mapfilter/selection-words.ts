// A filter said back in words while it is typed (mode-mapfilter.ts): the
// selection algebra's symbols are the short form, and this is the long one.
import type { Ask, Selection } from "./selection-algebra";

const SLOT_KEYS = ["word", "mode", "body", "scene", "concept"] as const;

const SLOT_WORDS: Record<(typeof SLOT_KEYS)[number], string> = {
  word: "word",
  mode: "mode",
  body: "body",
  scene: "scene",
  concept: "concept",
};

function sayAsk(ask: Ask): string {
  const parts = SLOT_KEYS.flatMap(key => {
    const wanted = ask[key];
    if (wanted === undefined) return [];
    if (key === "word") return wanted === "*" ? ["a word"] : [`a word starting “${wanted}”`];
    if (wanted === "" || wanted === "*") return [`a ${SLOT_WORDS[key]}`];
    return key === "body" ? [`a body holding “${wanted}”`] : [`a ${SLOT_WORDS[key]} starting “${wanted}”`];
  });
  return parts.length ? `lines with ${parts.join(" and ")}` : "every line";
}

/** The nodes in hand. None is an empty selection, not a missing word. */
export function selectionMark(count: number): string {
  return count > 0 ? `selection[${count}]` : "selection[]";
}

/** A selection in words, as the filter says it back while it is typed. */
export function describeSelection(selection: Selection): string {
  switch (selection.kind) {
    case "all": return "every node";
    case "held": return "the nodes selected";
    case "ask": return sayAsk(selection.ask);
    case "not": return `all but ${describeSelection(selection.of)}`;
    case "and": return selection.of.map(describeSelection).join(", that are also ");
    case "or": return selection.of.map(describeSelection).join(", or ");
    case "diff": return `${describeSelection(selection.left)}, without ${describeSelection(selection.right)}`;
  }
}
