import ace, {createEditSession} from 'ace-builds/src-noconflict/ace';
import 'ace-builds/src-noconflict/theme-monokai';
import 'ace-builds/src-noconflict/mode-javascript';
import {removeAllNodes}         from "../../simulation/nodes/data/set";
import {mapNodes, pushNode}     from "../../simulation/nodes/data/operate";
import {removeObsoleteEdges}    from "../../simulation/edges/data/set";
import {getAllNodes}            from "../../simulation/nodes/data/selectors/multiple";
import {filterNodeCollection}   from "../../simulation/nodes/management/mutation";
import {getSelectedNodes, setSelection} from "../../simulation/selection";
import {clearAsked, isCanvasNode, setAsked} from "../../simulation/asked";
import { getHeldLine } from "../spw/held-line";
import {
  acknowledgeSpwashiLonging,
  assignSpwashiCallbacks,
}                              from "../../spwashi/callbacks";
import {reinitSpwashi, tickSpwashi} from "../../spwashi/simulation-state";
import {getSpwashiItem, setSpwashiItem} from "../../spwashi/storage";
import type { FactshiftSimulationNode } from "../../../ts/types/global";
import { readLineSlots } from "../spw/line-slots";
import { holdsLine, parseSelection, touchedSlots } from "./selection-algebra";
import { castLine, parseCast } from "./slot-cast";
import { castHeld, lineOf, scopePlaces, writeHeld } from "./places";
import { initMapLike } from "./map-like";
import type { SlotKey } from "../../vendor/spw-reader/reader.min.js";

type MapFilterEditor = ReturnType<typeof ace.edit>;
type NodeMapper = (
  node: FactshiftSimulationNode,
  index: number,
) => FactshiftSimulationNode;
type NodePredicate = (
  node: FactshiftSimulationNode,
  index: number,
) => boolean;

type UndoName = {
  id: string;
  name: string;
  identity?: string;
  frame?: string;
};

// A cast's undo: the names of the canvas's own nodes, and the held line as it was.
type Undo = { names: UndoName[]; held: string | null };

function canvasNodes(): FactshiftSimulationNode[] {
  return getAllNodes().filter(isCanvasNode);
}

function hardResetNodes(nodes: FactshiftSimulationNode[]): void {
  removeAllNodes();
  pushNode(...nodes);
  removeObsoleteEdges(nodes);
  reinitSpwashi();
}

function retain(pass: (node: FactshiftSimulationNode) => boolean): FactshiftSimulationNode[] {
  const next = filterNodeCollection(node => !isCanvasNode(node) || pass(node));
  removeObsoleteEdges(next);
  reinitSpwashi();
  return next.filter(isCanvasNode);
}

function compileEditorFunction<T extends (...args: any[]) => unknown>(
  source: string,
  fallback: T,
  label: string,
): T {
  if (!source.trim()) return fallback;

  try {
    const compiled = new Function(`"use strict"; return (${source});`)();
    if (typeof compiled !== 'function') {
      throw new TypeError(`${label} must evaluate to a function`);
    }
    return compiled as T;
  } catch (error) {
    acknowledgeSpwashiLonging(`wondering about ${label}`);
    console.error(`Failed to compile ${label}`, error);
    return fallback;
  }
}

function focusField(selector: string): void {
  const field = document.querySelector<HTMLElement>(selector);
  if (!field) return;
  field.focus();
}

function insertToken(input: HTMLInputElement, token: string, caretBack = 0): void {
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? start;
  input.value = input.value.slice(0, start) + token + input.value.slice(end);
  const caret = start + token.length - caretBack;
  input.focus();
  input.setSelectionRange(caret, caret);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function showCount(output: HTMLElement | null, shown: string): void {
  if (output) output.textContent = shown;
}

function light(nodes: FactshiftSimulationNode[]): void {
  setAsked(nodes);
  tickSpwashi();
}

export function initializeMapFilterMode(): void {
  const mapEditor = initEditor('#node-mapper', 'map-nodes-fn', `d => {
  d.r = (Math.random() * 30) + (Math.random() * 50);
  return d;
}`);
  const filterEditor = initEditor('#node-filter', 'filter-nodes-fn', `d => d.kind === 'nominal'`);
  if (!mapEditor || !filterEditor) return;

  const castField = document.querySelector<HTMLInputElement>('#map-cast');
  const castCount = document.querySelector<HTMLElement>('[data-role=map-count]');
  const castButton = document.querySelector<HTMLButtonElement>('#submit-node-mapper');
  const undoButton = document.querySelector<HTMLButtonElement>('[data-action=map-undo]');
  const filterField = document.querySelector<HTMLInputElement>('#node-filter-query');
  const filterCount = document.querySelector<HTMLElement>('[data-role=filter-count]');
  const filterButton = document.querySelector<HTMLButtonElement>('#submit-node-filter');
  const mapForm = document.querySelector<HTMLFormElement>('[data-role=map-cast]');
  const filterForm = document.querySelector<HTMLFormElement>('[data-role=filter-query]');
  if (!castField || !castButton || !filterField || !filterButton || !mapForm || !filterForm) {
    acknowledgeSpwashiLonging('wondering about map and filter');
    return;
  }

  castField.value = getSpwashiItem<string>('map-cast') || '';
  filterField.value = getSpwashiItem<string>('filter-query') || '';
  let undo: Undo | null = null;

  const mapPanel = document.querySelector<HTMLElement>('#map-mode-container');
  // "like this" selects the lines shaped alike; with no cast line, they stay lit.
  const mapLike = mapPanel ? initMapLike(mapPanel, () => paintMap()) : null;

  const paintMap = (): void => {
    const cast = parseCast(castField.value);
    mapForm.dataset.slots = cast?.slot ?? '';
    if (!cast) {
      showCount(castCount, '');
      castButton.disabled = true;
      light(mapLike?.likedNodes() ?? []);
      return;
    }
    const scope = scopePlaces();
    const hits = scope.filter(place => castLine(place.line, cast));
    showCount(castCount, `${hits.length}/${scope.length}`);
    castButton.disabled = hits.length === 0;
    light(hits.map(place => place.node));
  };

  const paintFilter = (): void => {
    const selection = parseSelection(filterField.value);
    const slots = selection ? touchedSlots(selection) : [];
    filterForm.dataset.slots = slots.join(' ');
    if (!selection) {
      showCount(filterCount, '');
      filterButton.disabled = true;
      light([]);
      return;
    }
    const held = new Set(getSelectedNodes().map(node => String(node.id ?? '')));
    const nodes = canvasNodes();
    const hits = nodes.filter(node => holdsLine(lineOf(node), selection, held.has(String(node.id ?? ''))));
    showCount(filterCount, `${hits.length}/${nodes.length}`);
    // Keeping nothing would empty the canvas with no way back: keep waits for a match.
    filterButton.disabled = hits.length === 0;
    light(hits);
  };

  const cast = (): void => {
    const parsed = parseCast(castField.value);
    if (!parsed) return;
    const hits = scopePlaces().filter(place => castLine(place.line, parsed));
    if (!hits.length) return;
    // A node made on the canvas is renamed; a line of the held line is rewritten in it.
    const loose = hits.filter(place => !place.path).map(place => place.node);
    const inHeld = hits.flatMap(place => (place.path ? [place.path] : []));
    undo = {
      names: loose.map(node => ({
        id: String(node.id ?? ''),
        name: lineOf(node),
        identity: node.identity,
        frame: node.frame,
      })),
      held: inHeld.length ? getHeldLine() : null,
    };
    for (const node of loose) {
      const before = lineOf(node);
      const next = castLine(before, parsed);
      if (!next) continue;
      if (node.identity === before) node.identity = next;
      node.name = next;
      if (parsed.slot === 'mode') node.frame = readLineSlots(next).mode || undefined;
    }
    const rewritten = inHeld.length ? castHeld(inHeld, parsed) : 0;
    if (undoButton) undoButton.disabled = false;
    setSpwashiItem('map-cast', castField.value);
    showCount(castCount, `* ${loose.length + rewritten}`);
    tickSpwashi();
  };

  const undoCast = (): void => {
    if (!undo) return;
    const byId = new Map(canvasNodes().map(node => [String(node.id ?? ''), node]));
    for (const prior of undo.names) {
      const node = byId.get(prior.id);
      if (!node) continue;
      node.name = prior.name;
      node.identity = prior.identity;
      node.frame = prior.frame;
    }
    if (undo.held !== null) writeHeld(undo.held);
    undo = null;
    if (undoButton) undoButton.disabled = true;
    paintMap();
  };

  const keep = (): void => {
    const selection = parseSelection(filterField.value);
    if (!selection) return;
    const held = new Set(getSelectedNodes().map(node => String(node.id ?? '')));
    const kept = retain(node => holdsLine(lineOf(node), selection, held.has(String(node.id ?? ''))));
    setSelection(kept);
    setSpwashiItem('filter-query', filterField.value);
    clearAsked();
    showCount(filterCount, `* ${kept.length}`);
    tickSpwashi();
  };

  castField.addEventListener('input', paintMap);
  filterField.addEventListener('input', paintFilter);
  mapForm.addEventListener('submit', (event) => {
    event.preventDefault();
    cast();
  });
  filterForm.addEventListener('submit', (event) => {
    event.preventDefault();
    keep();
  });
  undoButton?.addEventListener('click', undoCast);
  mapForm.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach(button => {
    button.addEventListener('click', () => putSlot(castField, button.dataset.slot as SlotKey));
  });
  filterForm.querySelectorAll<HTMLButtonElement>('[data-insert]').forEach(button => {
    button.addEventListener('click', () => {
      const token = button.dataset.insert ?? '';
      const caretBack = button.dataset.caret ? Number(button.dataset.caret) : 0;
      insertToken(filterField, token, caretBack);
    });
  });

  assignSpwashiCallbacks({
    onMapMode: () => {
      focusField('#map-cast');
      paintMap();
      mapLike?.refresh();
    },
    onFilterMode: () => {
      focusField('#node-filter-query');
      paintFilter();
    },
  });

  wireScript(mapEditor, '[data-action=submit-mapper-js]', () => {
    const source = mapEditor.getValue();
    const mapFunction = compileEditorFunction<NodeMapper>(source, node => node, 'map function');
    hardResetNodes(mapNodes(mapFunction) as FactshiftSimulationNode[]);
    setSpwashiItem('map-nodes-fn', source);
    showCount(castCount, '* js');
  });
  wireScript(filterEditor, '[data-action=submit-filter-js]', () => {
    const source = filterEditor.getValue();
    const filterFunction = compileEditorFunction<NodePredicate>(source, () => true, 'filter function');
    const nodes = canvasNodes();
    const allowed = new Set(nodes.filter((node, index) => filterFunction(node, index)));
    const kept = retain(node => allowed.has(node));
    setSelection(kept);
    setSpwashiItem('filter-nodes-fn', source);
    clearAsked();
    showCount(filterCount, `* ${kept.length}`);
  });

  castButton.disabled = true;
  filterButton.disabled = true;
  if (document.body.dataset.mode === 'map') {
    paintMap();
    mapLike?.refresh();
  }
  else if (document.body.dataset.mode === 'filter') paintFilter();
}

function putSlot(input: HTMLInputElement, slot: SlotKey): void {
  const value = input.value.trim();
  if (/\[[a-z]+\]/.test(value)) {
    input.value = value.replace(/\[[a-z]+\]/, `[${slot}]`);
  } else if (value.includes('~>')) {
    input.value = `[${slot}]{${value}}`;
  } else if (value) {
    input.value = `[${slot}]{${value} ~> }`;
  } else {
    input.value = `[${slot}]{* ~> }`;
  }
  input.focus();
  const caret = input.value.endsWith('}') ? input.value.length - 1 : input.value.length;
  input.setSelectionRange(caret, caret);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function initEditor(selector: string, key: string, fallback: string): MapFilterEditor | undefined {
  const host = document.querySelector<HTMLElement>(selector);
  if (!host) {
    acknowledgeSpwashiLonging(`wondering about ${selector}`);
    return;
  }
  const editor = ace.edit(host);
  const saved = getSpwashiItem<string>(key) || fallback;
  editor.setSession(createEditSession(saved, 'ace/mode/javascript'));
  editor.setOptions({ useWorker: false });
  editor.setTheme('ace/theme/monokai');
  editor.session.setMode('ace/mode/javascript');
  editor.commands.bindKey('Tab', null);
  host.closest('details')?.addEventListener('toggle', () => {
    if (!(host.closest('details') as HTMLDetailsElement | null)?.open) return;
    (editor as unknown as { resize?: () => void }).resize?.();
  });
  return editor;
}

function wireScript(editor: MapFilterEditor, selector: string, run: () => void): void {
  const button = document.querySelector<HTMLButtonElement>(selector);
  if (!button) return;
  button.addEventListener('click', run);
  void editor;
}
