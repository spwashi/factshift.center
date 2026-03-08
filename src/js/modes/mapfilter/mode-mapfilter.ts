import ace, {createEditSession} from 'ace-builds/src-noconflict/ace';
import 'ace-builds/src-noconflict/theme-monokai';
import 'ace-builds/src-noconflict/mode-javascript';
import {setDocumentMode}        from "../index";
import {removeAllNodes}         from "../../simulation/nodes/data/set";
import {mapNodes, pushNode}     from "../../simulation/nodes/data/operate";
import {selectOppositeNodes}    from "../../simulation/nodes/data/selectors/multiple";
import {removeObsoleteEdges}    from "../../simulation/edges/data/set";
import {
  acknowledgeSpwashiLonging,
  assignSpwashiCallbacks,
}                              from "../../spwashi/callbacks";
import {reinitSpwashi}         from "../../spwashi/simulation-state";
import {getSpwashiItem, setSpwashiItem} from "../../spwashi/storage";
import type { FactshiftSimulationNode } from "../../../ts/types/global";

type MapFilterEditor = ReturnType<typeof ace.edit>;
type NodeMapper = (
  node: FactshiftSimulationNode,
  index: number,
) => FactshiftSimulationNode;
type NodePredicate = (
  node: FactshiftSimulationNode,
  index: number,
) => boolean;

function hardResetNodes(nodes: FactshiftSimulationNode[]): void {
  removeAllNodes();
  pushNode(...nodes);
  removeObsoleteEdges(nodes);
  reinitSpwashi();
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

function focusModeContainer(selector: string, label: string): void {
  const container = document.querySelector<HTMLElement>(selector);
  if (!container) {
    acknowledgeSpwashiLonging(`wondering about ${label}`);
    return;
  }

  container.tabIndex = 0;
  container.focus();
}

function initMapEditor(): MapFilterEditor | undefined {
  const nodeMapper = document.querySelector<HTMLElement>('#node-mapper');
  if (!nodeMapper) {
    acknowledgeSpwashiLonging('wondering about node mapper');
    return;
  }
  return ace.edit('node-mapper');
}

export function initializeMapFilterMode(): void {
  const mapEditor = initMapEditor();
  if (!mapEditor) {
    acknowledgeSpwashiLonging('wondering about map editor');
    return;
  }
  const activeMapEditor = mapEditor;
  const mapKey   = 'map-nodes-fn';
  const mapValue = getSpwashiItem<string>(mapKey) || `d => {
  d.r = (Math.random() * 30) + (Math.random() * 50);
  return d;
}`;
  activeMapEditor.setSession(createEditSession(mapValue, 'ace/mode/javascript'));
  assignSpwashiCallbacks({
    onMapMode: () => {
      focusModeContainer('#map-mode-container', 'map mode container');
    }
  });

  const filterEditor = ace.edit('node-filter');
  const filterKey    = 'filter-nodes-fn';
  const filterValue  = getSpwashiItem<string>(filterKey) || `d => d.kind === 'nominal'`;
  filterEditor.setSession(createEditSession(filterValue, 'ace/mode/javascript'));
  assignSpwashiCallbacks({
    onFilterMode: () => {
      focusModeContainer('#filter-mode-container', 'filter mode container');
    }
  });


  [filterEditor, activeMapEditor].forEach((editor) => {
    editor.setOptions({useWorker: false});
    editor.setTheme('ace/theme/monokai');
    editor.session.setMode('ace/mode/javascript');
    // ignore tab key
    editor.commands.bindKey('Tab', null);
  });

  const mapSubmit = document.querySelector<HTMLButtonElement>('#submit-node-mapper');
  if (!mapSubmit) {
    acknowledgeSpwashiLonging('wondering about map submit');
    return;
  }
  mapSubmit.onclick = submitMapper;

  const filterSubmit = document.querySelector<HTMLButtonElement>('#submit-node-filter');
  if (!filterSubmit) {
    acknowledgeSpwashiLonging('wondering about filter submit');
    return;
  }
  filterSubmit.onclick = submitFilter;

  function submitMapper(): void {
    const mapFnString = activeMapEditor.getValue();
    const mapFunction = compileEditorFunction<NodeMapper>(
      mapFnString,
      d => d,
      'map function',
    );
    const nodes = mapNodes(mapFunction) as FactshiftSimulationNode[];
    hardResetNodes(nodes);
    setSpwashiItem(mapKey, mapFnString);
    setDocumentMode('');
  }

  function submitFilter(): void {
    const filterFnString = filterEditor.getValue();
    const filterFunction = compileEditorFunction<NodePredicate>(
      filterFnString,
      () => true,
      'filter function',
    );

    const nodes = selectOppositeNodes(filterFunction) as FactshiftSimulationNode[];

    hardResetNodes(nodes);
    setSpwashiItem(filterKey, filterFnString);
    setDocumentMode('');
  }
}
