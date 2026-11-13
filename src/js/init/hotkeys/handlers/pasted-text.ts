import {processRawInputAsJson} from "../../../modes/direct/mode-direct";
import {NODE_MANAGER}          from "../../../simulation/nodes/nodes";
import {pushNode}              from "../../../simulation/nodes/data/operate";
import {appendLinks}           from "../../../simulation/edges/management/index";
import {reinitSpwashi}         from "../../../spwashi/simulation-state";
import {loadSpwText, openSpwTreePath} from "../../../modes/spw/spw-talk";
import {classifySpwInput}            from "../../../modes/spw/spw-tree";
import {setDocumentMode}             from "../../../modes/index";
import {sayNearHandle}               from "../../../ui/handle-said";
import type {
  FactshiftSimulationLink,
  FactshiftSimulationNode,
} from "../../../../ts/types/global";

function getNodeId(nodeOrId: FactshiftSimulationLink["source"]): string | number | undefined {
  if (typeof nodeOrId === "string" || typeof nodeOrId === "number") {
    return nodeOrId;
  }
  return nodeOrId?.id;
}

function rebindLinks(
  links: FactshiftSimulationLink[],
  nodes: FactshiftSimulationNode[],
): FactshiftSimulationLink[] {
  const nodesById = new Map(
    nodes
      .filter(node => node.id !== undefined)
      .map(node => [node.id as string | number, node] as const),
  );

  return links.flatMap(link => {
    const source = nodesById.get(getNodeId(link.source) ?? "");
    const target = nodesById.get(getNodeId(link.target) ?? "");
    if (!source || !target) {
      return [];
    }

    return [{
      ...link,
      source,
      target,
    }];
  });
}

export function processPastedText(clipboardText: string): boolean | undefined {
  const data = processRawInputAsJson(clipboardText);
  if (data) {
    if (data.nodes.length === 0) {
      return false;
    }
    const nodes = data.nodes.filter(NODE_MANAGER.filterNode);
    nodes.forEach(NODE_MANAGER.processNode);
    pushNode(...nodes);
    const edges = rebindLinks(data.links, nodes);
    appendLinks(...edges);
    reinitSpwashi();
    return true;
  }

  // Not JSON: parse as Spw document or statements into the thread
  const text = String(clipboardText ?? "").trim();
  if (text) {
    const classified = classifySpwInput(text);
    if (classified.kind === "spw-url") {
      try {
        const parsed = new URL(text);
        const inlineSpw = parsed.searchParams.get("spw");
        if (inlineSpw) {
          const count = loadSpwText(inlineSpw, "url");
          if (count > 0) {
            setDocumentMode("spw", false, true);
            sayNearHandle("~paste[url] · spw param");
            return true;
          }
        }
      } catch { /* fall through to crawler */ }
      void openSpwTreePath(text);
      setDocumentMode("spw", false, true);
      return true;
    }
    const count = loadSpwText(text, "pasted");
    if (count > 0) {
      setDocumentMode("spw", false, true);
      if (classified.kind === "spw-script") {
        const refNote = classified.references.length > 0 ? ` · +${classified.references.length} refs` : "";
        sayNearHandle(`~paste[script] · ${count} expr${refNote}`);
      } else if (classified.kind === "spw-snippet") {
        sayNearHandle("~paste[snippet]");
      }
      return true;
    }
  }
  return;
}
