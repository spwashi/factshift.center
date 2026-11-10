import {processRawInputAsJson} from "../../../modes/direct/mode-direct";
import {NODE_MANAGER}          from "../../../simulation/nodes/nodes";
import {pushNode}              from "../../../simulation/nodes/data/operate";
import {appendLinks}           from "../../../simulation/edges/management/index";
import {reinitSpwashi}         from "../../../spwashi/simulation-state";
import {loadSpwText}           from "../../../modes/spw/spw-talk";
import {setDocumentMode}       from "../../../modes/index";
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
    const count = loadSpwText(text, "pasted");
    if (count > 0) {
      setDocumentMode("spw", false, true);
      return true;
    }
  }
  return;
}
