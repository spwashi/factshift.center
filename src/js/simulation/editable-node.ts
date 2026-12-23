// Names typed where they belong. ↑ from the lens adds a node named in place;
// a double-tap renames a node; a spawned slot opens with its placeholder (·)
// ready to fill. A node that is part of the held line is renamed in the line
// itself (held-line.ts), so the title, the reading and the anatomy follow,
// and its editor holds its whole composition: a part written water{rain}
// opens as water{rain}, from its word too. Tab and Shift+Tab settle and walk to
// the next or the previous title; in names (tap-mode.ts) Enter walks on too.
import { quickAddNode } from "./sketch";
import { svgPoint } from "./selection";
import { onStageView, stageScale } from "./camera";
import { shapeOf } from "./nodes/ui/paper";
import { removeNodeFromCollection } from "./nodes/management/mutation";
import { getNodeCollection } from "./nodes/management/collection";
import { reinitSpwashi } from "../spwashi/simulation-state";
import { editLine, segmentsOf } from "../modes/spw/line-anatomy";
import { getHeldLine, setHeldLine } from "../modes/spw/held-line";
import type { FactshiftSimulationNode } from "../../ts/types/global";

export const PLACEHOLDER = "·";

/** A one-line field on a node, or at a point; it settles with the typed value, or null on Escape. */
export function openNameEditor(
  { on, x = innerWidth / 2, y = innerHeight / 2, value = '', label = 'Name', onSettle, step, walk = false }: {
    /** The node it names, by id: the field lies on its slip and goes where it goes. */
    on?: unknown;
    x?: number; y?: number; value?: string; label?: string; onSettle: (value: string | null) => void;
    /** Walk to another title once this one settles: Tab (+1), Shift+Tab (-1), and Enter when walking. */
    step?: (by: 1 | -1) => void; walk?: boolean;
  },
): void {
  document.querySelector("#node-name-editor")?.remove();
  const input = document.body.appendChild(document.createElement("input"));
  input.id = "node-name-editor";
  input.type = "text";
  input.value = value;
  input.placeholder = "name";
  input.setAttribute("aria-label", label);
  input.setAttribute("autocapitalize", "off");
  input.setAttribute("autocorrect", "off");
  input.setAttribute("enterkeyhint", "done");
  input.spellcheck = false;
  const seat = () => {
    const group = on === undefined ? null : document.querySelector(`#simulation g.node-group[data-node-id="${CSS.escape(String(on))}"]`);
    const paper = group && shapeOf(group)?.getBoundingClientRect();
    let at = { x, y };
    if (paper?.width) {
      at = { x: paper.x + paper.width / 2, y: paper.y + paper.height / 2 };
      const title = group!.querySelector("text");
      input.style.minWidth = `${Math.round(paper.width)}px`;
      input.style.minHeight = `${Math.round(paper.height)}px`;
      if (title) input.style.setProperty("--type", `${Math.round(parseFloat(getComputedStyle(title).fontSize) * stageScale())}px`);
    }
    const half = input.offsetWidth / 2 + 8;
    input.style.left = `${Math.min(Math.max(at.x, half), window.innerWidth - half)}px`;
    input.style.top = `${Math.max(at.y, 40)}px`;
  };
  seat();
  const leave = onStageView(seat);

  let settled = false;
  const settle = (result: string | null) => {
    if (settled) return;
    settled = true;
    leave();
    input.remove();
    onSettle(result);
  };
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      settle(input.value.trim());
      if (walk) step?.(1);
    } else if (event.key === "Tab" && step) {
      event.preventDefault();
      settle(input.value.trim());
      step(event.shiftKey ? -1 : 1);
    } else if (event.key === "Escape") {
      event.preventDefault();
      settle(null);
    }
    event.stopPropagation();
  });
  input.addEventListener("blur", () => settle(input.value.trim()));
  input.focus({ preventScroll: true });
  input.select();
}

const isLineNode = (node: FactshiftSimulationNode): boolean => String(node.id ?? "").startsWith("anatomy:");

/** What a slot's node shows, without its brace: (atlas) → atlas, <person> → person. */
const bare = (name: string): string => name.replace(/^\((.*)\)$/, "$1").replace(/^<(.*)>$/, "$1");

/** Write one slot of the held line, named by the path of a node in its anatomy. */
export function writeSlot(segments: string[], value: string): void {
  const line = getHeldLine() || PLACEHOLDER;
  const next = editLine(line, segments, (target, slots, parts) => {
    const part = /^part(\d+)$/.exec(target);
    if (part) parts[Number(part[1])] = value;
    else if (target === "word") slots.word = value || PLACEHOLDER;
    else if (target === "mode" || target === "scene" || target === "concept" || target === "charge" || target === "body") {
      slots[target] = value;
    }
  });
  if (next !== getHeldLine()) setHeldLine(next);
}

/**
 * A node of the line's whole composition, and the place to write it back: a
 * part or a nested expression's word is its whole term (water{rain}); the
 * line's own word, its scene, concept and charge are their slots; a body
 * folded to its braces is its body as written, braces and all
 * (brace-folds.ts), and is written back inside them.
 */
function compositionOf(node: FactshiftSimulationNode): { segments: string[]; value: string } | null {
  const line = getHeldLine();
  if (!line || !isLineNode(node)) return null;
  const segments = segmentsOf(node.id);
  if (segments.at(-1) === "literal") {
    let body: string | null = null;
    editLine(line, [...segments.slice(0, -1), ""], (_target, slots) => {
      body = slots.body;
    });
    return body === null ? null : { segments: [...segments.slice(0, -1), "body"], value: `{${body}}` };
  }
  const term = segments.at(-1) === "word" && segments.length > 1 && /^part\d+$/.test(segments.at(-2) ?? "")
    ? segments.slice(0, -1)
    : segments;
  const last = term.at(-1) ?? "";
  let value: string | null = null;
  editLine(line, [...term.slice(0, -1), ""], (_target, slots, parts) => {
    const part = /^part(\d+)$/.exec(last);
    if (part) value = parts[Number(part[1])] ?? null;
    else if (last === "word" || last === "scene" || last === "concept" || last === "charge") value = slots[last] ?? null;
  });
  return value === null ? null : { segments: term, value };
}

// Titles in reading order: the line's charge, word, parts, scene and concept
// (each nested term in its place), then every other node as the canvas holds them.
const RANK: Record<string, number> = { charge: 0, word: 1, scene: 3, concept: 4 };
const keyOf = (id: unknown): number[] => segmentsOf(id).flatMap(segment => {
  const part = /^part(\d+)$/.exec(segment);
  return part ? [2, Number(part[1])] : [RANK[segment] ?? 5, 0];
});
function titlesInOrder(): FactshiftSimulationNode[] {
  const nodes = getNodeCollection();
  const line = nodes.filter(isLineNode).sort((a, b) => {
    const ka = keyOf(a.id);
    const kb = keyOf(b.id);
    for (let i = 0; i < Math.max(ka.length, kb.length); i += 1) {
      const gap = (ka[i] ?? -1) - (kb[i] ?? -1);
      if (gap) return gap;
    }
    return 0;
  });
  return [...line, ...nodes.filter(each => !isLineNode(each))];
}

/** Open the title that comes before or after this node's, once the canvas has redrawn. */
function walkFrom(node: FactshiftSimulationNode, by: 1 | -1, walk: boolean): void {
  requestAnimationFrame(() => {
    const titles = titlesInOrder();
    if (!titles.length) return;
    const at = titles.findIndex(each => String(each.id) === String(node.id));
    const next = titles[((at < 0 ? (by > 0 ? -1 : 0) : at) + by + titles.length) % titles.length];
    renameNode(next, { walk });
  });
}

/** Rename a node where it is, or `at` a point when it is not drawn; a node of the held line is renamed in the line, its whole composition at hand. */
export function renameNode(node: FactshiftSimulationNode, { walk = false, at }: { walk?: boolean; at?: { x: number; y: number } } = {}): void {
  const current = String(node.name ?? "");
  const composed = compositionOf(node);
  openNameEditor({
    on: node.id,
    x: at?.x,
    y: at?.y,
    value: composed ? (composed.value === PLACEHOLDER ? "" : composed.value) : current === PLACEHOLDER ? "" : bare(current),
    label: `Rename ${current}`,
    walk,
    step: (by) => walkFrom(node, by, walk),
    onSettle: (value) => {
      if (value === null) return;
      if (composed) {
        if (value === composed.value) return;
        // A body as written is written back inside its braces: {seed, water, sun} → seed, water, sun.
        const written = composed.segments.at(-1) === "body" ? value.trim().replace(/^\{([\s\S]*)\}$/, "$1") : value;
        writeSlot(composed.segments, written || (composed.segments.at(-1) === "word" ? PLACEHOLDER : written));
        return;
      }
      if (isLineNode(node)) {
        writeSlot(segmentsOf(node.id), value || (segmentsOf(node.id).at(-1) === "word" ? PLACEHOLDER : value));
        return;
      }
      const live = getNodeCollection().find(each => each.id === node.id);
      if (!live || !value) return;
      live.name = value;
      reinitSpwashi();
    },
  });
}

export function addEditableNode(clientX: number, clientY: number): void {
  const svg = document.querySelector<SVGSVGElement>("#simulation");
  if (!svg) return;
  const frame = svg.getBoundingClientRect();
  const x = Math.min(Math.max(clientX, frame.left + 24), frame.right - 24);
  const y = Math.min(Math.max(clientY, frame.top + 24), frame.bottom - 24);
  const at = svgPoint(svg, x, y);
  const node = quickAddNode(at.x, at.y);
  // It arrives named from the names word (node:3), selected: Enter keeps
  // the name, typing replaces it, and an emptied name takes the node back.
  openNameEditor({
    on: node.id,
    x,
    y,
    value: String(node.name ?? ""),
    label: "Name the new node",
    onSettle: (value) => {
      // A reinit rebuilds the collection, so the node on the canvas is found by
      // its id, not by the object quickAddNode returned.
      const live = getNodeCollection().find(each => each.id === node.id);
      if (!live) return;
      if (value) {
        live.name = value;
        live.identity = value;
      } else {
        removeNodeFromCollection(live);
      }
      reinitSpwashi();
    },
  });
}
